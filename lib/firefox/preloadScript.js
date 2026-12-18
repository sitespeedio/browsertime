// WebDriver BiDi runs a preload script as a function, but Chrome runs
// --injectJs as statements. Statements given to BiDi as a function do
// nothing, without an error. Wrap statements in a function, so the same
// script works in all browsers. A script that already is a function (what
// --help told Firefox users to do) is used as it is.
const FUNCTION_START =
  /^\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*=>|[\w$]+\s*=>)/;

export function toPreloadFunction(script) {
  return FUNCTION_START.test(script) ? script : `() => {\n${script}\n}`;
}
