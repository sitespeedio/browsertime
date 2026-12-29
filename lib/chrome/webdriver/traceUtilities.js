import { getLogger } from '@sitespeed.io/log';
import { findMainFrameIds } from '../trace/tracing-processor.js';
const log = getLogger('browsertime.chrome');

function getLargestContentfulPaintEvent(traceEvents) {
  const lcpCandidates = traceEvents.filter(
    task => task.name === 'largestContentfulPaint::Candidate'
  );

  if (lcpCandidates.length > 0) {
    let lcpEvent = lcpCandidates[0];

    for (const candidate of lcpCandidates) {
      if (candidate.ts > lcpEvent.ts) {
        lcpEvent = candidate;
      }
    }
    return lcpEvent;
  } else {
    log.info('No LCP event found in the trace');
  }
}

function getFirstContentFulPaintEvent(traceEvents) {
  // Get first contentful paint
  const fcpEvent = traceEvents.find(
    task => task.name === 'firstContentfulPaint'
  );

  if (fcpEvent) {
    return fcpEvent;
  } else {
    log.info('Did not find the FCP event in the trace');
  }
}

function getRecalculateStyleElementsAndTimeBefore(traceEvents, timestamp) {
  const recalculatesBefore = traceEvents.filter(
    task =>
      task.cat === 'disabled-by-default-devtools.timeline' &&
      task.name === 'ScheduleStyleRecalculation' &&
      task.ts < timestamp
  );

  const updateLayoutTree = traceEvents.filter(
    task =>
      task.cat === 'blink,devtools.timeline' &&
      task.name === 'UpdateLayoutTree' &&
      // Chrome can also log an instant event without a duration
      task.dur !== undefined &&
      task.ts < timestamp &&
      recalculatesBefore.some(
        recalculate => task.args.beginData.frame === recalculate.args.data.frame
      )
  );
  let elements = 0;
  let duration = 0;
  let maxElements = 0;
  let maxDuration = 0;
  for (let a of updateLayoutTree) {
    elements += a.args.elementCount;
    duration += a.dur;
    maxElements = Math.max(maxElements, a.args.elementCount);
    maxDuration = Math.max(maxDuration, a.dur);
  }

  return {
    count: updateLayoutTree.length,
    elements,
    durationInMillis: duration / 1000,
    maxElements,
    maxDurationInMillis: maxDuration / 1000
  };
}

export async function getRenderBlocking(trace) {
  const renderBlockingInfo = {};

  // A request in an iframe blocks the render of the iframe, not of the page
  let mainFrameId;
  try {
    mainFrameId = findMainFrameIds(trace.traceEvents).frameId;
  } catch {
    log.debug('Could not find the main frame in the trace');
  }

  const urlsWithBlockingInfo = trace.traceEvents.filter(
    task =>
      task.cat === 'devtools.timeline' &&
      task.name === 'ResourceSendRequest' &&
      task.args.data.url &&
      task.args.data.renderBlocking &&
      (!mainFrameId || task.args.data.frame === mainFrameId)
  );
  for (let asset of urlsWithBlockingInfo) {
    renderBlockingInfo[asset.args.data.url] = asset.args.data.renderBlocking;
  }

  const fcpEvent = getFirstContentFulPaintEvent(trace.traceEvents);
  const lcpEvent = getLargestContentfulPaintEvent(trace.traceEvents);

  const renderBlocking = { recalculateStyle: {}, requests: {} };

  if (fcpEvent) {
    const beforeFCP = getRecalculateStyleElementsAndTimeBefore(
      trace.traceEvents,
      fcpEvent.ts
    );
    renderBlocking.recalculateStyle.beforeFCP = beforeFCP;
  }

  if (lcpEvent) {
    const beforeLCP = getRecalculateStyleElementsAndTimeBefore(
      trace.traceEvents,
      lcpEvent.ts
    );
    renderBlocking.recalculateStyle.beforeLCP = beforeLCP;
  }

  return { renderBlockingInfo, renderBlocking };
}
