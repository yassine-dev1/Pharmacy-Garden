const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');

const load = Module._load;
const previous = new Map(['.ts', '.tsx'].map(extension => [extension, require.extensions[extension]]));
for (const extension of previous.keys()) {
  require.extensions[extension] = (module, filename) => module._compile(ts.transpileModule(
    fs.readFileSync(filename, 'utf8'), { compilerOptions: {
      module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022,
    } },
  ).outputText, filename);
}

let session, mapStatus;
Module._load = function (name, ...args) {
  if (name === 'react') return { ...load.call(this, name, ...args), useMemo: fn => fn(), useEffect() {},
    useState: initial => [initial, () => {}], useSyncExternalStore: () => ({ status: mapStatus, attempt: 1 }) };
  if (name === 'react-native') return { ActivityIndicator: 'ActivityIndicator', Pressable: 'Pressable',
    ScrollView: 'ScrollView', Text: 'Text', View: 'View', StyleSheet: { create: styles => styles } };
  if (name === 'react-native-safe-area-context') return { SafeAreaView: 'SafeAreaView' };
  if (name === 'expo-router') return { Redirect: 'Redirect' };
  if (name.endsWith('/useNearest')) return { useNearest: () => ({ state: session }) };
  return load.call(this, name, ...args);
};

const { PharmacyMap } = require('../../components/PharmacyMap.tsx');
const ResultMapScreen = require('../../app/result-map.tsx').default;
Module._load = load;
for (const [extension, loader] of previous) {
  if (loader) require.extensions[extension] = loader;
  else delete require.extensions[extension];
}

const origin = { latitude: 33.59, longitude: -7.62 };
const results = Array.from({ length: 10 }, (_, index) => ({ id: index + 1, name: `Démo ${index + 1}`,
  latitude: 33.60 + index * 0.001, longitude: -7.62 }));

function elements(node) {
  if (Array.isArray(node)) return node.flatMap(elements);
  return node?.props ? [node, ...elements(node.props.children)] : [];
}

test('Carte : réessai seulement après échec ou délai, avec une cible minimale de 48 dp', () => {
  for (const [status, expected] of [['loading', false], ['ready', false], ['error', true], ['timed_out', true]]) {
    mapStatus = status;
    const tree = PharmacyMap({ origin, pharmacy: results[0], pharmacyName: results[0].name, source: 'demo' });
    const retry = elements(tree).find(node => node.type === 'Pressable');
    assert.equal(Boolean(retry), expected, status);
    if (retry) assert.ok(retry.props.style({ pressed: false })[0].minHeight >= 48);
  }
  mapStatus = 'error';
  assert.ok(!elements(PharmacyMap({ origin, pharmacy: null, pharmacyName: '', source: 'demo' }))
    .some(node => node.type === 'Pressable'));
});

test('Plein écran : une session vide redirige vers l’accueil sans coordonnées', () => {
  session = { status: 'idle', results: [], origin: null, route: { data: null } };
  const tree = ResultMapScreen();
  assert.equal(tree.type, 'Redirect');
  assert.deepEqual(tree.props.href, { pathname: '/', params: { notice: 'map-session-expired' } });
});

test('Plein écran : dix repères issus de la session et trajet de la seule sélection', () => {
  session = { status: 'success', results, origin, source: 'demo', searchId: 7, selectedId: 10,
    route: { data: { geometry: { coordinates: [[-7.62, 33.59], [-7.62, results[9].latitude]] } } } };
  const map = elements(ResultMapScreen()).find(node => node.type === PharmacyMap);
  assert.ok(map.props.interactive);
  assert.equal(map.props.pharmacy.id, 10);
  assert.equal(map.props.selectedPharmacyId, 10);
  assert.deepEqual(map.props.pharmacies.map(row => row.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(map.props.routeCoordinates, [origin, { latitude: results[9].latitude, longitude: -7.62 }]);
});
