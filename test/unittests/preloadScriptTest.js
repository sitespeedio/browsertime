import test from 'ava';
import { toPreloadFunction } from '../../lib/firefox/preloadScript.js';

test('Wraps statements in a function', t => {
  t.is(
    toPreloadFunction("performance.mark('injected');"),
    "() => {\nperformance.mark('injected');\n}"
  );
  t.is(
    toPreloadFunction(
      'const end = Date.now() + 300; while (Date.now() < end) {}'
    ),
    '() => {\nconst end = Date.now() + 300; while (Date.now() < end) {}\n}'
  );
});

test('Keeps a script that already is a function', t => {
  for (const script of [
    "() => { performance.mark('a'); }",
    "  async () => { performance.mark('a'); }",
    "function () { performance.mark('a'); }",
    "async function named() { performance.mark('a'); }",
    "(a, b) => { performance.mark('a'); }",
    "a => performance.mark('a')"
  ]) {
    t.is(toPreloadFunction(script), script);
  }
});

test('Wraps a call that only looks like a function', t => {
  t.is(toPreloadFunction('functionCall();'), '() => {\nfunctionCall();\n}');
});
