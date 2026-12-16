// The profile data uses null, like the JSON that Firefox writes
/* eslint-disable unicorn/no-null */
import test from 'ava';
import { analyzeGeckoProfile } from '../../lib/firefox/geckoProfileAnalysis.js';

const URL = 'https://example.com/page';
const LONG_URL =
  'https://example.com/w/load.php?lang=en&modules=ext.alpha%2Cbeta%7Cext.gamma%7Cext.c';

// A main thread in the raw Gecko format. Its process starts 1000 ms after
// the time origin 0, so a sample at 100 is 1100 ms from the navigation
// start, and a sample at -1050 is before it. Frame 0 is native with no
// category (it gets the category of its caller), frame 1 is JavaScript in
// app.js, frame 2 is Layout, frame 3 is Idle and frame 4 is JavaScript in
// a URL that Firefox cut at 200 characters.
function pageThread() {
  return {
    name: 'GeckoMain',
    stringTable: [
      'native',
      'run (https://example.com/app.js:1:2)[3]',
      'Layout',
      'Idle',
      `load (${LONG_URL.padEnd(200, 'x').slice(0, 200)}:1:2)[4]`,
      'LongTask'
    ],
    frameTable: {
      schema: { location: 0, relevantForJS: 1, category: 6 },
      data: [
        [0, false],
        [1, false, null, null, null, null, 4],
        [2, false, null, null, null, null, 3],
        [3, false, null, null, null, null, 0],
        [4, false, null, null, null, null, 4]
      ]
    },
    // Stack 1 is native called from app.js, so it counts as JavaScript
    stackTable: {
      schema: { prefix: 0, frame: 1 },
      data: [
        [null, 1],
        [0, 0],
        [null, 2],
        [null, 3],
        [null, 4]
      ]
    },
    samples: {
      schema: { stack: 0, time: 1 },
      data: [
        [1, -1050],
        [1, 100],
        [1, 120],
        [2, 140],
        [2, 160],
        [3, 180],
        [4, 200],
        [4, 220],
        [4, 240]
      ]
    },
    markers: {
      schema: { name: 0, startTime: 1, endTime: 2, phase: 3 },
      data: [
        [5, -1500, -1400, 1],
        [5, 100, 180, 1],
        [5, 200, 260, 1]
      ]
    }
  };
}

function profile() {
  return {
    meta: {
      interval: 5,
      categories: [
        { name: 'Idle' },
        { name: 'Other' },
        { name: 'Test' },
        { name: 'Layout' },
        { name: 'JavaScript' }
      ]
    },
    threads: [],
    processes: [
      {
        meta: { startTime: 500 },
        pages: [{ url: 'about:blank' }],
        threads: [{ ...pageThread(), samples: { schema: {}, data: [] } }]
      },
      {
        meta: { startTime: 1000 },
        pages: [{ url: URL }],
        threads: [pageThread()]
      }
    ]
  };
}

test('Splits the main thread time of the page by category', t => {
  const result = analyzeGeckoProfile(profile(), `${URL}#top`, 0);
  // Samples before the navigation start and idle time do not count. The
  // last sample stands for one interval (5 ms).
  t.deepEqual(result.categories, {
    other: 0,
    layout: 40,
    javaScript: 85,
    gcCc: 0,
    dom: 0,
    graphics: 0,
    network: 0
  });
});

test('Gives the CPU time per script', t => {
  const result = analyzeGeckoProfile(profile(), URL, 0);
  t.deepEqual(
    result.urls.map(entry => entry.url),
    [LONG_URL.padEnd(200, 'x').slice(0, 200), 'https://example.com/app.js']
  );
  t.is(result.urls[0].value, 45);
  t.is(result.urls[1].value, 40);
  // The cut module name at the end is left out of the label
  t.is(result.urls[0].label, 'load.php[scripts:ext.alpha]');
});

test('Gives the long tasks in ms from the navigation start', t => {
  const result = analyzeGeckoProfile(profile(), URL, 0);
  t.deepEqual(result.longTasks, [
    { duration: 80, name: 'self', startTime: 1100, attribution: [] },
    { duration: 60, name: 'self', startTime: 1200, attribution: [] }
  ]);
});

test('Gives nothing without a thread for the page or a time origin', t => {
  t.is(analyzeGeckoProfile(profile(), 'https://other.example/', 0), undefined);
  t.is(analyzeGeckoProfile(profile(), URL), undefined);
});
