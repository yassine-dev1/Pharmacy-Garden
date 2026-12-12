const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

const loader = require.extensions['.ts'];
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(
  fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } },
).outputText, filename);
const { parseRadiusMeters, getBufferRegion, distanceMeters, shouldDisplayFix } = require('./bufferGeometry.ts');
const { createBufferSession, FIRST_FIX_TIMEOUT_MS, UPDATE_TIMEOUT_MS } = require('./bufferSession.ts');
if (loader) require.extensions['.ts'] = loader;
else delete require.extensions['.ts'];

const origin = { latitude: 33.59, longitude: -7.62 };
const point = offset => ({ ...origin, latitude: origin.latitude + offset });
const flush = () => new Promise(resolve => setImmediate(resolve));
const granted = { granted: true, canAskAgain: true };
const denied = { granted: false, canAskAgain: true };

function fixture(options = {}) {
  let time = 100_000;
  let nextId = 0;
  const jobs = new Map(), watches = [];
  const calls = { read: 0, request: 0, service: 0 };
  const clock = {
    now: () => time,
    setTimeout(fn, delay) { jobs.set(++nextId, { fn, at: time + delay }); return nextId; },
    clearTimeout(handle) { jobs.delete(handle); },
  };
  const source = {
    async getPermission() { calls.read++; return options.permission ?? granted; },
    async requestPermission() { calls.request++; return options.request ? options.request() : granted; },
    async servicesEnabled() { calls.service++; return options.services ?? true; },
    async watch(fix, fail) {
      const entry = { fix, fail, removals: 0, remove() { entry.removals++; } };
      watches.push(entry);
      if (options.watch) await options.watch();
      return entry;
    },
  };
  const session = createBufferSession(source, clock);
  session.setFocused(true);
  session.setForeground(true);
  return {
    session, state: session.getSnapshot, calls, watches, jobs,
    now: clock.now,
    emit(coords = origin, timestamp = time, accuracyM = 12, index = watches.length - 1) {
      watches[index].fix({ ...coords, timestamp, accuracyM });
    },
    advance(ms) {
      time += ms;
      for (const [id, job] of [...jobs]) {
        if (job.at <= time && jobs.delete(id)) job.fn();
      }
    },
  };
}

test('Rayon : virgule, point, conversion en mètres et bornes incluses', () => {
  for (const [input, value] of [['5', 5000], ['5,25', 5250], [' 5.25 ', 5250], ['.1', 100], ['0,1', 100], ['200', 200000]]) {
    assert.equal(parseRadiusMeters(input), value);
  }
  for (const value of ['', ' ', 'texte', '0', '-1', '0,099', '200.001', 'NaN', 'Infinity', '∞', '1e1', '1,2.3']) {
    assert.equal(parseRadiusMeters(value), null, value);
  }
});

test('Cadrage : marge suffisante, longitude élargie en latitude et cas proches du pôle', () => {
  const equator = getBufferRegion({ latitude: 0, longitude: 0 }, 5000);
  const north = getBufferRegion({ latitude: 65, longitude: 179.99 }, 5000);
  assert.ok(distanceMeters({ latitude: 0, longitude: 0 }, { latitude: equator.latitudeDelta / 2, longitude: 0 }) > 5000);
  assert.ok(north.longitudeDelta > equator.longitudeDelta);
  assert.equal(north.longitude, 179.99);
  assert.ok(getBufferRegion(origin, 200000).latitudeDelta > getBufferRegion(origin, 100).latitudeDelta);
  assert.ok(Object.values(getBufferRegion({ latitude: 90, longitude: 180 }, 200000)).every(Number.isFinite));
  assert.equal(getBufferRegion({ latitude: NaN, longitude: 0 }, 5000), null);
  assert.equal(getBufferRegion(origin, Infinity), null);
});

test('Déplacement : seuil de 10 m, intervalle minimal de 1 s et rafraîchissement après 10 s', () => {
  assert.ok(distanceMeters({ latitude: 0, longitude: 179.99999 }, { latitude: 0, longitude: -179.99999 }) < 3);
  assert.equal(shouldDisplayFix(origin, point(0.001), 999), false);
  assert.equal(shouldDisplayFix(origin, point(0.00001), 1000), false);
  assert.equal(shouldDisplayFix(origin, point(0.0001), 1000), true);
  assert.equal(shouldDisplayFix(origin, origin, 9999), false);
  assert.equal(shouldDisplayFix(origin, origin, 10000), true);
});

test('Permission au clic seulement, déplacement du centre et rayon indépendant de l’abonnement', async () => {
  const f = fixture({ permission: denied });
  assert.deepEqual(f.calls, { read: 0, request: 0, service: 0 });
  f.session.start(); f.session.start(); await flush();
  assert.deepEqual(f.calls, { read: 1, request: 1, service: 1 });
  f.emit();
  assert.equal(f.state().radiusM, 5000);
  assert.equal(f.state().fix.latitude, origin.latitude);
  f.advance(2000); f.emit(point(0.002));
  assert.equal(f.state().fix.latitude, point(0.002).latitude);
  assert.equal(f.state().radiusM, 5000);
  f.session.setRadiusText('12,5');
  f.session.setRadiusText('');
  assert.equal(f.state().radiusM, 12500);
  assert.equal(f.state().radiusInvalid, true);
  assert.equal(f.watches.length, 1);
  assert.equal(f.calls.request, 1);
});

test('Refus simple ou définitif et services désactivés : aucune souscription', async () => {
  for (const [options, code, prompts] of [
    [{ permission: denied, request: async () => denied }, 'permission', 1],
    [{ permission: { granted: false, canAskAgain: false } }, 'blocked', 0],
    [{ services: false }, 'services', 0],
  ]) {
    const f = fixture(options);
    f.session.start(); await flush();
    assert.equal(f.state().error, code);
    assert.equal(f.calls.request, prompts);
    assert.equal(f.watches.length, 0);
    assert.equal(f.state().fix, null);
  }
});

test('Le délai commence après la permission et une permission ouverte reste unique au retour', async () => {
  let answer;
  const f = fixture({ permission: denied, request: () => new Promise(resolve => { answer = resolve; }) });
  f.session.start(); await flush();
  f.advance(FIRST_FIX_TIMEOUT_MS * 2);
  assert.equal(f.state().status, 'permission');
  f.session.setForeground(false); f.session.setForeground(true);
  answer(granted); await flush();
  assert.equal(f.calls.request, 1);
  assert.equal(f.watches.length, 1);
  f.advance(FIRST_FIX_TIMEOUT_MS);
  assert.equal(f.state().error, 'timeout');
  assert.equal(f.watches[0].removals, 1);
});

test('Pause au fond, reprise sans ancienne position et arrêt définitif à la sortie de page', async () => {
  const f = fixture();
  f.session.start(); await flush(); f.emit();
  f.session.setRadiusText('7');
  f.session.setForeground(false);
  assert.equal(f.watches[0].removals, 1);
  assert.equal(f.state().fix, null);
  assert.equal(f.jobs.size, 0);
  f.advance(1000); f.emit(point(0.001));
  assert.equal(f.state().status, 'paused');
  f.session.setForeground(true); await flush();
  f.emit(point(0.001), f.now() - 10);
  f.emit(point(0.002), f.now(), 12, 0);
  assert.equal(f.state().fix, null);
  f.emit(point(0.003));
  assert.equal(f.state().fix.latitude, point(0.003).latitude);
  assert.equal(f.state().radiusM, 7000);
  assert.equal(f.calls.request, 0);
  f.session.setFocused(false);
  assert.equal(f.watches[1].removals, 1);
  assert.equal(f.state().fix, null);
  assert.equal(f.jobs.size, 0);
  f.session.setFocused(true); await flush();
  assert.equal(f.watches.length, 2);
});

test('Arrêter retire même un abonnement livré tardivement', async () => {
  let resolve;
  const f = fixture({ watch: () => new Promise(done => { resolve = done; }) });
  f.session.start(); await flush();
  f.session.stop();
  resolve(); await flush();
  f.emit();
  assert.equal(f.watches[0].removals, 1);
  assert.equal(f.state().status, 'idle');
  assert.equal(f.state().fix, null);
  assert.equal(f.jobs.size, 0);
});

test('Erreurs natives et perte de mesures : effacement du cercle puis réessai', async () => {
  const f = fixture();
  f.session.start(); await flush(); f.emit();
  f.watches[0].fail();
  assert.equal(f.state().error, 'unavailable');
  assert.equal(f.state().fix, null);
  f.session.start(); await flush(); f.emit(origin, f.now(), Infinity);
  assert.equal(f.state().fix.accuracyM, null);
  f.advance(UPDATE_TIMEOUT_MS);
  assert.equal(f.state().error, 'timeout');
  assert.equal(f.state().fix, null);
  assert.equal(f.watches[1].removals, 1);
});

test('Fixes non valides ou en rafale : aucun rendu avant une mesure fraîche admissible', async () => {
  const f = fixture();
  f.session.start(); await flush();
  f.emit(point(1), f.now() - 10);
  f.emit({ latitude: Infinity, longitude: 0 });
  f.emit(origin, f.now() + 10);
  assert.equal(f.state().fix, null);
  f.emit();
  const first = f.state().fix;
  f.advance(100); f.emit(point(0.005));
  assert.equal(f.state().fix, first);
  f.advance(9900); f.emit(origin);
  assert.equal(f.state().fix.timestamp, f.now());
});
