import test from 'ava';
import vm from 'node:vm';
import { clsHighlightScript } from '../../lib/core/engine/command/util/lsHighlightScript.js';

const viewport = { innerWidth: 1000, innerHeight: 800 };

function shift(startTime, value, node, previousY, currentY) {
  return {
    startTime,
    value,
    hadRecentInput: false,
    sources: [
      {
        node,
        previousRect: { x: 0, y: previousY, width: 200, height: 50 },
        currentRect: { x: 0, y: currentY, width: 200, height: 50 }
      }
    ]
  };
}

// Run the script with fake layout shift entries and a canvas that records
// what is drawn.
function highlight(entries, limit = 0.01) {
  const drawn = [];
  const labels = [];
  let rectsInPath = 0;
  const context = {
    beginPath: () => (rectsInPath = 0),
    rect: (x, y, width, height) => {
      rectsInPath++;
      drawn.push({ x, y, width, height });
    },
    fill: () => {
      if (rectsInPath > 1) throw new Error('fill paints more than one rect');
    },
    stroke: () => {
      if (rectsInPath > 1) throw new Error('stroke paints more than one rect');
    },
    setLineDash: () => {},
    fillRect: () => {},
    fillText: text => labels.push(text),
    measureText: text => ({ width: text.length * 10 })
  };
  const canvas = { style: {}, getContext: () => context };
  const sandbox = {
    window: viewport,
    document: {
      createElement: () => canvas,
      body: { appendChild: () => {} }
    },
    PerformanceObserver: class {
      observe() {}
      takeRecords() {
        return entries;
      }
    },
    options: { color: 'red', limit }
  };
  vm.runInNewContext(
    `(function() { ${clsHighlightScript} }).call(null, options)`,
    sandbox
  );
  return { drawn, labels };
}

test('Highlights the session that gives the CLS', t => {
  const big = {};
  const small = {};
  const smaller = {};
  // Three sessions: the first is the worst. A smaller later session must
  // not replace it.
  const { labels } = highlight([
    shift(100, 0.3, big, 0, 100),
    shift(3000, 0.1, small, 200, 300),
    shift(6000, 0.05, smaller, 400, 500)
  ]);
  t.deepEqual(labels, ['0.3000']);
});

test('Draws one dashed and one solid box for each element', t => {
  const banner = {};
  // An animation: the same element moves in many small shifts
  const entries = [];
  for (let index = 0; index < 10; index++) {
    entries.push(
      shift(1000 + index * 16, 0.005, banner, index * 10, (index + 1) * 10)
    );
  }
  const { drawn, labels } = highlight(entries);
  // Where it was before the first shift, and where it was after the last
  t.deepEqual(
    drawn.map(r => r.y),
    [0, 100]
  );
  // The small shifts add up to more than the limit, so the element is shown
  t.deepEqual(labels, ['0.0500']);
});

test('Skips elements under the limit', t => {
  const { drawn, labels } = highlight([shift(100, 0.005, {}, 0, 10)]);
  t.is(drawn.length, 0);
  t.is(labels.length, 0);
});
