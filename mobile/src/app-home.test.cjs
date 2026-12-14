const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');

const calls = [];
let session;
let useStateIndex;
let stateSlots;
let HomeScreen;
const load = Module._load;
const extensions = new Map(['.ts', '.tsx'].map(ext => [ext, require.extensions[ext]]));
try {
  for (const ext of extensions.keys()) {
    require.extensions[ext] = (module, filename) => module._compile(ts.transpileModule(
      fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
    ).outputText, filename);
  }
  Module._load = function (name, ...args) {
    if (name === 'react') return {
      useCallback: callback => callback,
      useRef: current => ({ current }),
      useState(initial) {
        const index = useStateIndex++;
        if (!(index in stateSlots)) stateSlots[index] = typeof initial === 'function' ? initial() : initial;
        return [stateSlots[index], value => { stateSlots[index] = value; }];
      },
    };
    if (name === 'expo-router') return { Link: 'Link', useFocusEffect() {}, useLocalSearchParams: () => ({}),
      useRouter: () => ({ navigate: pathname => calls.push(pathname) }) };
    if (name === 'react-native') return { Pressable: 'Pressable', ScrollView: 'ScrollView', Text: 'Text',
      TextInput: 'TextInput', View: 'View', StyleSheet: { create: styles => styles } };
    if (name === '../components/Interface') return { ActionButton: 'ActionButton', Panel: 'Panel', Screen: 'Screen' };
    if (name === '../features/nearest/useNearest') return { useNearest: () => session };
    return load.call(this, name, ...args);
  };
  HomeScreen = require('./app/index.tsx').default;
} finally {
  Module._load = load;
  for (const [ext, previous] of extensions) {
    if (previous) require.extensions[ext] = previous;
    else delete require.extensions[ext];
  }
}

const originalDemoMode = process.env.EXPO_PUBLIC_DEMO_MODE;
test.beforeEach(() => {
  delete process.env.EXPO_PUBLIC_DEMO_MODE;
  calls.length = 0;
  stateSlots = [];
  session = {
    state: { status: 'idle', limit: 3, filter: 'open' },
    setLimit: limit => (calls.push(limit), true),
    search: () => (calls.push('current'), true),
    searchDemo: () => (calls.push('demo'), true),
  };
});
test.after(() => {
  if (originalDemoMode === undefined) delete process.env.EXPO_PUBLIC_DEMO_MODE;
  else process.env.EXPO_PUBLIC_DEMO_MODE = originalDemoMode;
});

function nodes(element) {
  if (Array.isArray(element)) return element.flatMap(nodes);
  if (!element?.props) return [];
  return [element, ...nodes(element.props.children)];
}

function render() {
  useStateIndex = 0;
  return nodes(HomeScreen());
}

test('Le sélecteur accepte le clavier et borne les boutons de 1 à 10', () => {
  const input = () => render().find(node => node.type === 'TextInput').props;
  const minus = () => render().find(node => node.props.title === '−').props;
  const plus = () => render().find(node => node.props.title === '+').props;
  assert.equal(input().value, '3');
  minus().onPress();
  minus().onPress();
  assert.equal(input().value, '1');
  assert.equal(minus().disabled, true);
  input().onChangeText('9');
  plus().onPress();
  assert.equal(input().value, '10');
  assert.equal(plus().disabled, true);

  const search = () => render().find(node => node.props.title === 'Rechercher près de moi').props.onPress();
  for (const value of ['', 'abc', '0', '-1', '1.5', '11']) {
    input().onChangeText(value);
    assert.ok(minus().disabled && plus().disabled);
    search();
    assert.ok(render().some(node => node.props.children === 'Saisissez un nombre entier de 1 à 10.'));
  }
  assert.deepEqual(calls, []);
  input().onChangeText('10');
  search();
  assert.deepEqual(calls, [10, 'current', '/result']);
});

test('La démo est proposée seulement en mode démo ou après un refus de localisation', () => {
  const link = () => render().find(node => node.props.children?.props?.children === 'Utiliser la position de démo');
  assert.equal(link(), undefined);
  session.state = { ...session.state, status: 'error', error: { code: 'services_disabled' } };
  assert.equal(link(), undefined);
  for (const code of ['permission_denied', 'permission_blocked']) {
    session.state = { ...session.state, error: { code } };
    assert.ok(link());
  }
  session.state = { ...session.state, status: 'idle' };
  process.env.EXPO_PUBLIC_DEMO_MODE = 'true';
  link().props.onPress();
  assert.deepEqual(calls, [3, 'demo', '/result']);
});

test('Chaque carte a une seule cible et une ligne qui réunit son icône, son texte et sa flèche', () => {
  const links = render().filter(node => node.type === 'Link');
  assert.deepEqual(links.map(node => node.props.href), ['/status', '/coverage', '/position-buffer']);
  for (const { props } of links) {
    const target = props.children;
    assert.equal(target.props.accessibilityRole, 'link');
    assert.ok(target.props.accessibilityLabel.includes('. '));
    const row = target.props.children({ pressed: true });
    assert.equal(row.props.style[0].flexDirection, 'row');
    assert.ok(row.props.style[0].minHeight >= 48);
    assert.equal(row.props.children.length, 3);
    assert.notEqual(row.props.style[1].backgroundColor, row.props.style[0].backgroundColor);
  }
});
