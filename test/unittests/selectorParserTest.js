import test from 'ava';
import {
  parseSelector,
  xpathLiteral
} from '../../lib/core/engine/command/selectorParser.js';

test('Quote plain text in single quotes', t => {
  t.is(xpathLiteral('Read more'), "'Read more'");
});

test('Quote text that contains an apostrophe with double quotes', t => {
  t.is(xpathLiteral("Don't miss"), `"Don't miss"`);
});

test('Use concat() for text with both quote kinds', t => {
  t.is(xpathLiteral(`It's "new"`), `concat('It', "'", 's "new"')`);
});

test('Build a valid link locator for text with an apostrophe', t => {
  const { locator } = parseSelector("link:Don't miss");
  t.is(locator.value, `//a[text()="Don't miss"]`);
});
