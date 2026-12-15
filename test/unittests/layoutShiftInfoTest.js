import test from 'ava';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const script = readFileSync(
  path.resolve(
    __dirname,
    '..',
    '..',
    'browserscripts',
    'pageinfo',
    'cumulativeLayoutShiftInfo.js'
  ),
  'utf8'
);

// A minimal DOM node: enough for the path and the tag in the script
function element(nodeName, attributes = {}, parent) {
  const node = {
    nodeName: nodeName.toUpperCase(),
    id: attributes.id ?? '',
    parentNode: parent,
    childNodes: [],
    hasAttribute: name => name in attributes,
    getAttribute: name => attributes[name]
  };
  if (parent) parent.childNodes.push(node);
  return node;
}

function shift(startTime, value, node, previousRect, currentRect) {
  const rect = { x: 0, y: 0, width: 100, height: 50 };
  return {
    startTime,
    value,
    hadRecentInput: false,
    sources: [
      {
        node,
        previousRect: previousRect ?? rect,
        currentRect: currentRect ?? rect
      }
    ]
  };
}

function run(entries) {
  return vm.runInNewContext(script, {
    // The script copies an element into a document without a window
    document: {
      implementation: {
        createHTMLDocument: () => ({
          importNode: node => ({
            outerHTML: `<${node.nodeName.toLowerCase()}>`
          })
        })
      }
    },
    PerformanceObserver: class {
      static supportedEntryTypes = ['layout-shift'];
      observe() {}
      takeRecords() {
        return entries;
      }
    }
  });
}

test('Lists the shifts of the session that gives the CLS', t => {
  const html = element('html', {}, { nodeName: '#document', childNodes: [] });
  const body = element('body', {}, html);
  const node = element('div', { id: 'x' }, body);
  // Three sessions: the first is the worst. A smaller later session must
  // not replace it.
  const shifts = run([
    shift(100, 0.3, node),
    shift(3000, 0.1, node),
    shift(6000, 0.05, node)
  ]);
  t.deepEqual(
    shifts.map(s => s.score),
    [0.3]
  );
});

test('Names elements by id, then class, then position', t => {
  const html = element('html', {}, { nodeName: '#document', childNodes: [] });
  const body = element('body', {}, html);
  element('div', {}, body);
  const container = element('div', { class: 'mw-page-container wide' }, body);
  element('div', {}, body);
  const plain = element('div', {}, body);
  const banner = element('div', { id: 'banner', class: 'b' }, body);
  const shifts = run([
    shift(100, 0.1, container),
    shift(110, 0.1, plain),
    shift(120, 0.1, banner)
  ]);
  t.deepEqual(
    shifts.map(s => s.domPath[0]),
    ['body > div.mw-page-container', 'body > div:eq(3)', 'body > div#banner']
  );
});

test('Has the place before and after the shift for each element', t => {
  const html = element('html', {}, { nodeName: '#document', childNodes: [] });
  const body = element('body', {}, html);
  const banner = element('div', { id: 'banner' }, body);
  const shifts = run([
    shift(
      100,
      0.1,
      banner,
      { x: 0, y: 0, width: 1000.4, height: 0 },
      { x: 0, y: 0, width: 1000.4, height: 519.6 }
    )
  ]);
  t.deepEqual(shifts[0].rects, [
    {
      previous: { x: 0, y: 0, width: 1000, height: 0 },
      current: { x: 0, y: 0, width: 1000, height: 520 }
    }
  ]);
});
