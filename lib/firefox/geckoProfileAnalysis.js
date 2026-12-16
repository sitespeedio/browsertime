import { labelForUrl } from '../chrome/mediawikiResourceLoader.js';

// What the main thread of the tested page did, from a Gecko profile (the
// raw format that Services.profiler.dumpProfileToFileAsync writes).
// Firefox has no Long Task API for pages, but the profile has the long
// tasks as markers, and each sample has a category, so this gives Firefox
// what the Chrome trace gives Chrome: the time per kind of work, the CPU
// time per script, and the long tasks.

// Firefox's own categories, not the Chrome ones: Firefox's Layout also
// has the style work, so mapping it to Chrome's names would mix two
// meanings in the same metric. Idle is not work, and Profiler is the
// overhead of the profiler itself.
const CATEGORY_KEYS = {
  Layout: 'layout',
  JavaScript: 'javaScript',
  'GC / CC': 'gcCc',
  DOM: 'dom',
  Graphics: 'graphics',
  Network: 'network'
};
const NOT_WORK = new Set(['Idle', 'Profiler']);

// Scripts with less CPU time than this are left out, like for Chrome
const SCRIPT_LIMIT_MS = 10;

// A sample stands for the time until the next one, but a gap (the
// profiler was paused) must not count as work
const MAX_SAMPLE_INTERVALS = 10;

// "name (https://example.com/a.js:12:3)[69]", also with " line 485 >
// injectedScript" for a script that a script tag or eval added. The
// number in brackets is the index of the resource.
const SCRIPT_LOCATION =
  /\((https?:\/\/[^\s)]+?)(?: line \d+ > [^:)]+)?:\d+:\d+\)(?:\[\d+\])?$/;

// Firefox cuts the URL of a script in the profile at this length
const URL_LIMIT = 200;

const round = value => Math.round(value * 10) / 10;

// The last module name of a cut MediaWiki load.php URL is often cut too
// ("…%7Cext.c"), and the label names the first module in sort order, so
// leave the cut name out of the label
function labelFor(url) {
  return labelForUrl(
    url.length >= URL_LIMIT ? url.replace(/(%2C|%7C|,|\|)[^%,|]*$/i, '') : url
  );
}

// A table in the raw format leaves out empty values at the end of a row
function column(row, index) {
  return index < row.length ? row[index] : undefined;
}

function withoutHash(url) {
  return url ? url.split('#')[0] : url;
}

// The main thread of the content process that has the tested page.
// Several processes can have threads named GeckoMain, and only the one
// for the site (Isolated Web Content with Fission) has the page.
export function findPageThread(profile, url) {
  const wanted = withoutHash(url);
  let best;
  for (const process of profile.processes ?? []) {
    const hasPage = (process.pages ?? []).some(
      page => withoutHash(page.url) === wanted
    );
    if (!hasPage) {
      continue;
    }
    for (const thread of process.threads ?? []) {
      if (thread.name !== 'GeckoMain') {
        continue;
      }
      const samples = thread.samples?.data?.length ?? 0;
      if (!best || samples > best.samples) {
        best = { thread, startTime: process.meta.startTime, samples };
      }
    }
  }
  return best;
}

function categoryOf(thread, stackIndex, categoryNames) {
  const stacks = thread.stackTable;
  const frames = thread.frameTable;
  const prefix = stacks.schema.prefix;
  const frame = stacks.schema.frame;
  const category = frames.schema.category;
  // A frame without a category gets the category of its caller
  let index = stackIndex;
  while (index !== null && index !== undefined) {
    const value = column(frames.data[stacks.data[index][frame]], category);
    if (value !== null && value !== undefined) {
      return categoryNames[value];
    }
    index = stacks.data[index][prefix];
  }
}

// The script of the innermost JavaScript frame of the stack
function scriptOf(thread, stackIndex) {
  const stacks = thread.stackTable;
  const frames = thread.frameTable;
  const prefix = stacks.schema.prefix;
  const frame = stacks.schema.frame;
  const location = frames.schema.location;
  let index = stackIndex;
  while (index !== null && index !== undefined) {
    const name =
      thread.stringTable[frames.data[stacks.data[index][frame]][location]];
    const match = SCRIPT_LOCATION.exec(name);
    if (match) {
      return match[1];
    }
    index = stacks.data[index][prefix];
  }
}

function longTasksOf(thread, offset) {
  const markers = thread.markers;
  const schema = markers.schema;
  const tasks = [];
  for (const marker of markers.data) {
    if (thread.stringTable[marker[schema.name]] !== 'LongTask') {
      continue;
    }
    const start = marker[schema.startTime];
    const end = column(marker, schema.endTime);
    if (!start || !end || end <= start) {
      continue;
    }
    const startTime = start - offset;
    if (startTime < 0) {
      continue;
    }
    // The same shape as the Long Task API entries in Chrome
    tasks.push({
      duration: round(end - start),
      name: 'self',
      startTime: round(startTime),
      attribution: []
    });
  }
  return tasks.toSorted((a, b) => a.startTime - b.startTime);
}

/**
 * Analyse the main thread of the tested page in a Gecko profile.
 * @param {Object} profile - The profile as written by the Gecko profiler.
 * @param {string} url - The tested URL.
 * @param {number} timeOrigin - performance.timeOrigin of the page, so the
 *   times are in ms from the navigation start like the other metrics.
 * @returns {Object|undefined} categories, urls and longTasks, or undefined
 *   when the profile has no thread for the page.
 */
export function analyzeGeckoProfile(profile, url, timeOrigin) {
  const page = findPageThread(profile, url);
  if (!page || typeof timeOrigin !== 'number') {
    return;
  }
  const { thread } = page;
  // Times in a thread are ms from the start time of its process
  const offset = timeOrigin - page.startTime;
  const categoryNames = (profile.meta.categories ?? []).map(
    category => category.name
  );

  const categories = { other: 0 };
  for (const key of Object.values(CATEGORY_KEYS)) {
    categories[key] = 0;
  }
  const scripts = {};

  const samples = thread.samples;
  const stackColumn = samples.schema.stack;
  const timeColumn = samples.schema.time;
  const interval = profile.meta.interval || 1;
  for (let index = 0; index < samples.data.length; index++) {
    const sample = samples.data[index];
    const stack = column(sample, stackColumn);
    if (sample[timeColumn] < offset || stack === null || stack === undefined) {
      continue;
    }
    const next = samples.data[index + 1];
    const duration = next
      ? Math.min(
          next[timeColumn] - sample[timeColumn],
          interval * MAX_SAMPLE_INTERVALS
        )
      : interval;
    const category = categoryOf(thread, stack, categoryNames);
    if (NOT_WORK.has(category)) {
      continue;
    }
    categories[CATEGORY_KEYS[category] ?? 'other'] += duration;
    const script = scriptOf(thread, stack);
    if (script) {
      scripts[script] = (scripts[script] ?? 0) + duration;
    }
  }

  for (const key of Object.keys(categories)) {
    categories[key] = Math.round(categories[key]);
  }

  const urls = Object.entries(scripts)
    .filter(([, value]) => value > SCRIPT_LIMIT_MS)
    .map(([scriptUrl, value]) => {
      const entry = { url: scriptUrl, value: round(value) };
      const label = labelFor(scriptUrl);
      if (label) {
        entry.label = label;
      }
      return entry;
    })
    .toSorted((a, b) => b.value - a.value);

  return {
    categories,
    urls,
    longTasks: longTasksOf(thread, offset)
  };
}
