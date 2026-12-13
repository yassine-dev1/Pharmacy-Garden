const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');

const loaders = new Map(['.ts', '.tsx'].map(extension => [extension, require.extensions[extension]]));
for (const extension of loaders.keys()) {
  require.extensions[extension] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText, filename);
}
const { createRadiusSearch, BUFFER_MARKER_LIMIT, visibleRadiusPharmacies } = require('./radiusSearch.ts');
const { getWithinRadius } = require('../../api/client.ts');
const origin = { latitude: 33.59, longitude: -7.62 };
const fix = { ...origin, accuracyM: 12, timestamp: 100_000 };
const area = (radiusM = 5000, delta = 0) => ({ center: { ...origin, latitude: origin.latitude + delta }, radiusM });
const pharmacy = (id, active = false) => ({ id, name: `Fictive ${id}`, address: '', phone: null,
  latitude: origin.latitude + 0.001 * id, longitude: origin.longitude, distance_m: 111.2 * id,
  has_active_24h_duty: active, last_status: null, last_confirmed_at: null });
const empty = { pharmacies: [], total: 0, truncated: false };
const data = (rows, total = rows.length) => ({ pharmacies: rows, total, truncated: total > rows.length });
const selectedCalls = [];
let uiSearch;
const realLoad = Module._load;
Module._load = function (name, ...args) {
  if (name === 'react') return { ...realLoad.call(this, name, ...args), useMemo: fn => fn(),
    useRef: value => ({ current: value }), useState: value => [value, () => {}] };
  if (name === 'react-native') return { Text: 'Text', TextInput: 'TextInput', View: 'View', Pressable: 'Pressable',
    ScrollView: 'ScrollView', StyleSheet: { create: value => value } };
  if (name === 'react-native-safe-area-context') return { SafeAreaView: 'SafeAreaView' };
  if (name === './BufferMap') return { BufferMap: 'BufferMap' };
  if (name === './BufferPharmacyDetails') return { BufferPharmacyDetails: 'BufferPharmacyDetails' };
  if (name === './useRadiusSearch') return { useRadiusSearch: () => ({ state: uiSearch, select: id => selectedCalls.push(id) }) };
  if (name === './useBufferLocation') return { useBufferLocation: () => ({ state: { status: 'tracking', fix, radiusM: 5000 } }) };
  return realLoad.call(this, name, ...args);
};
const { BufferScreen } = require('./BufferScreen.tsx');
Module._load = realLoad;
for (const [extension, loader] of loaders) {
  if (loader) require.extensions[extension] = loader;
  else delete require.extensions[extension];
}

const flush = () => new Promise(resolve => setImmediate(resolve));
function rig() {
  let now = 100_000, id = 0;
  const jobs = new Map(), calls = [];
  const timer = { now: () => now, setTimeout(fn, delay) { jobs.set(++id, { fn, at: now + delay }); return id; },
    clearTimeout(key) { jobs.delete(key); } };
  const search = createRadiusSearch((center, radiusM, filter, limit, signal) =>
    new Promise((resolve, reject) => calls.push({ center, radiusM, filter, limit, signal, resolve, reject })), timer);
  return { search, calls, state: search.getSnapshot, jobs, advance(ms) {
    now += ms;
    for (const [key, job] of [...jobs]) if (job.at <= now && jobs.delete(key)) job.fn();
  } };
}

test('Rayon : le POST envoie les coordonnées dans le corps et applique le plafond demandé', async t => {
  const previousFetch = globalThis.fetch, previousUrl = process.env.EXPO_PUBLIC_API_URL;
  t.after(() => {
    globalThis.fetch = previousFetch;
    if (previousUrl !== undefined) process.env.EXPO_PUBLIC_API_URL = previousUrl;
    else delete process.env.EXPO_PUBLIC_API_URL;
  });
  process.env.EXPO_PUBLIC_API_URL = 'https://api.invalid';
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.invalid/api/pharmacies/within-radius');
    assert.equal(options.method, 'POST');
    assert.equal(options.cache, 'no-store');
    assert.deepEqual(JSON.parse(options.body), { lat: 33.59, lon: -7.62, radius_m: 5000, filter: '24h', limit: 1 });
    return new Response(JSON.stringify(data([pharmacy(1, true)], 130)));
  };
  assert.equal((await getWithinRadius(origin, 5000, '24h', 1)).total, 130);
  globalThis.fetch = async () => new Response(JSON.stringify(data([pharmacy(1), pharmacy(2)])));
  await assert.rejects(getWithinRadius(origin, 5000, 'open', 1), { code: 'invalid_response' });
});

test('Rayon : attente de 600 ms après la dernière saisie valide, résultats précédents maintenus', async () => {
  const f = rig();
  f.search.setArea(area());
  f.calls[0].resolve(data([pharmacy(1)])); await flush();
  f.search.setArea(area(3000));
  assert.equal(f.state().status, 'pending');
  assert.equal(f.state().result.total, 1);
  f.advance(500);
  f.search.setArea(area(2000));
  f.search.setArea(area(2000, 0.01));
  f.advance(599);
  assert.equal(f.calls.length, 1);
  f.advance(1);
  assert.equal(f.calls.length, 2);
  assert.equal(f.calls[1].radiusM, 2000);
  assert.deepEqual(f.calls[1].center, area(2000, 0.01).center);
  assert.equal(f.calls[1].limit, BUFFER_MARKER_LIMIT);
});

test('GPS : seuil 100 m ou 10 % et réponse annulée sur changement significatif', async () => {
  const f = rig();
  f.search.setArea(area(5000));
  f.search.setArea(area(5000, 0.004)); // environ 445 m < 500 m
  assert.equal(f.calls.length, 1);
  f.search.setArea(area(5000, 0.005));
  assert.equal(f.calls.length, 2);
  assert.ok(f.calls[0].signal.aborted);
  f.calls[0].resolve(data([pharmacy(1)])); await flush();
  assert.equal(f.state().result, null);
  f.calls[1].resolve(empty); await flush();
  assert.equal(f.state().status, 'ready');
  assert.equal(f.state().result.total, 0);

  const small = rig();
  small.search.setArea(area(100));
  small.search.setArea(area(100, 0.0005));
  assert.equal(small.calls.length, 1);
  small.search.setArea(area(100, 0.001));
  assert.equal(small.calls.length, 2);
});

test('Pause du suivi : annule la requête et l’édition, efface le résultat, reprise avec le filtre choisi', async () => {
  const f = rig();
  f.search.setFilter('24h');
  f.search.refresh();
  assert.equal(f.calls.length, 0);
  f.search.setArea(area());
  f.search.setArea(area(6000));
  assert.ok(f.calls[0].signal.aborted);
  f.search.setArea(null);
  f.advance(6000);
  f.calls[0].resolve(data([pharmacy(1, true)])); await flush();
  assert.equal(f.calls.length, 1);
  assert.equal(f.jobs.size, 0);
  assert.equal(f.state().result, null);
  assert.equal(f.state().status, 'idle');
  f.search.setArea(area(6000));
  assert.equal(f.calls[1].filter, '24h');
  f.search.setArea(null);
  assert.ok(f.calls[1].signal.aborted);
});

test('Filtre : annule l’ancienne réponse, repères sélectionnables et compatibles avec le cercle', async () => {
  const f = rig();
  f.search.setArea(area());
  f.calls[0].resolve(data([pharmacy(1), pharmacy(2, true)])); await flush();
  f.search.select(1);
  assert.equal(f.state().selectedId, 1);
  f.search.setFilter('24h');
  assert.equal(f.state().selectedId, null);
  assert.deepEqual(visibleRadiusPharmacies(f.state().result, area(), '24h').map(row => row.id), [2]);
  assert.deepEqual(visibleRadiusPharmacies(f.state().result, area(100), '24h'), []);
  f.search.select(1);
  assert.equal(f.state().selectedId, null);
  f.search.select(2);
  assert.equal(f.state().selectedId, 2);
  f.search.setFilter('open');
  assert.ok(f.calls[1].signal.aborted);
  f.calls[1].resolve(empty); await flush();
  assert.equal(f.state().result.total, 2);
});

test('Erreur : réponse précédente conservée, aucun réessai périodique, actualisation explicite', async () => {
  const f = rig();
  f.search.setArea(area());
  f.calls[0].resolve(data([pharmacy(1)])); await flush();
  f.search.refresh();
  f.calls[1].reject(new Error('Trace privée avec coordonnées')); await flush();
  assert.equal(f.state().status, 'error');
  assert.equal(f.state().result.total, 1);
  assert.doesNotMatch(f.state().error, /privée/);
  f.advance(20000);
  assert.equal(f.calls.length, 2);
  f.search.refresh();
  assert.equal(f.calls.length, 3);
});

function flatten(node) {
  if (Array.isArray(node)) return node.flatMap(flatten);
  return node?.props ? [node, ...flatten(node.props.children)] : [];
}

test('Écran : aide en zone vide, compteur tronqué et fiche reliée au toucher du repère', () => {
  const snapshot = { ...area(), filter: 'open', updatedAt: 100_000 };
  uiSearch = { status: 'ready', filter: 'open', result: { ...snapshot, ...empty } };
  const emptyText = flatten(BufferScreen()).filter(node => node.type === 'Text').map(node => node.props.children).join(' ');
  assert.match(emptyText, /Aucune pharmacie de garde dans 5 km/);
  assert.match(emptyText, /Augmentez le rayon/);
  uiSearch.result = { ...snapshot, ...data([pharmacy(1)], 51) };
  uiSearch.selectedId = 1;
  const tree = flatten(BufferScreen());
  const text = tree.filter(node => node.type === 'Text').map(node => node.props.children).join(' ');
  assert.match(text, /51 pharmacies de garde dans 5 km/);
  assert.match(text, /La carte affiche les .* pharmacies les plus proches/);
  const map = tree.find(node => node.type === 'BufferMap');
  assert.equal(map.props.pharmacies[0].id, 1);
  map.props.onSelect(1);
  assert.deepEqual(selectedCalls, [1]);
  assert.equal(tree.find(node => node.type === 'BufferPharmacyDetails').props.pharmacy.id, 1);
});
