const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');

let reports = [];
let StatusScreen;
const load = Module._load;
const extensions = new Map(['.ts', '.tsx'].map(ext => [ext, require.extensions[ext]]));
try {
  for (const ext of extensions.keys()) {
    require.extensions[ext] = (module, filename) => module._compile(ts.transpileModule(
      fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
    ).outputText, filename);
  }
  Module._load = function (name, ...args) {
    if (name === 'react') return { ...load.call(this, name, ...args), useEffect() {},
      useRef: value => ({ current: value }), useState: value => [value, () => {}] };
    if (name === 'react-native') return { View: 'View', Text: 'Text', FlatList: 'FlatList',
      RefreshControl: 'RefreshControl', StyleSheet: { create: styles => styles } };
    if (name === '../../hooks/usePolling') return { usePolling: () => ({ data: [[], reports] }) };
    if (name === './ConfirmationPanel') return { ConfirmationPanel: () => null };
    return load.call(this, name, ...args);
  };
  ({ StatusScreen } = require('./StatusScreen.tsx'));
} finally {
  Module._load = load;
  for (const [ext, previous] of extensions) {
    if (previous) require.extensions[ext] = previous;
    else delete require.extensions[ext];
  }
}

function keysFor(values) {
  reports = values;
  const list = StatusScreen().props.children.find(child => child?.type === 'FlatList');
  const rows = list.props.ListFooterComponent.props.children.at(-1);
  return rows.map(row => row.key);
}

const first = { id: 4, name: 'Officine fictive', status: 'open', confirmed_at: '2026-12-13T10:00:00Z', minutes_ago: 2 };
const second = { ...first, confirmed_at: '2026-12-13T10:00:01Z' };

test('L’historique garde des clés uniques pour plusieurs signalements de la même officine, même à la même seconde', () => {
  const keys = keysFor([first, second, { ...first }]);
  assert.equal(keys.length, 3);
  assert.equal(new Set(keys).size, 3);
  assert.deepEqual(keysFor([second, { ...first, minutes_ago: 3 }]), [keys[1], keys[0]]);
  const withoutTimestamp = keysFor([{ ...first, confirmed_at: undefined }, { ...first, confirmed_at: undefined }]);
  assert.equal(new Set(withoutTimestamp).size, 2);
});
