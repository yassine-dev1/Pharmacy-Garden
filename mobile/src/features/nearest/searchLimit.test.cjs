const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

const previous = require.extensions['.ts'];
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(
  fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } },
).outputText, filename);
const { parseSearchLimit, SEARCH_LIMIT_ERROR } = require('./searchLimit.ts');
if (previous) require.extensions['.ts'] = previous;
else delete require.extensions['.ts'];

test('Saisie : 1, 3 et 10 sont des limites valides', () => {
  for (const limit of [1, 3, 10]) assert.equal(parseSearchLimit(String(limit)), limit);
});

test('Saisie : vide, texte, zéro, hors borne, négatif et décimal sont refusés', () => {
  for (const input of ['', ' ', 'trois', '0', '11', '-1', '2.5', '3.0', '1e1', '99999999999999999999']) {
    assert.equal(parseSearchLimit(input), null, input);
  }
  assert.match(SEARCH_LIMIT_ERROR, /1 à 10/);
});
