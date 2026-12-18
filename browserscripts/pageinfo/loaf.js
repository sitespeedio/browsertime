(function () {
  // See https://developer.chrome.com/docs/web-platform/long-animation-frames
  if (
    PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')
  ) {
    const MAX_LOAFS_TO_CONSIDER = 10;
    const relevantLoadEntries = [];
    const observer = new PerformanceObserver(list => {});
    observer.observe({type: 'long-animation-frame', buffered: true});
    const entries = observer.takeRecords();

    let longestBlockingLoAFs = []
      .concat(entries)
      .sort((a, b) => b.blockingDuration - a.blockingDuration)
      .slice(0, MAX_LOAFS_TO_CONSIDER);

    // re-package
    for (let entry of longestBlockingLoAFs) {
      const info = {};
      // startTime places the frame on the page timeline (before or
      // after FCP/LCP/load); firstUIEventTimestamp > 0 means an input
      // was waiting while this frame blocked — the INP connection.
      info.startTime = entry.startTime;
      info.firstUIEventTimestamp = entry.firstUIEventTimestamp;
      info.blockingDuration = entry.blockingDuration;
      info.duration = entry.duration;
      info.styleAndLayoutStart = entry.styleAndLayoutStart;
      info.renderStart = entry.renderStart;
      info.workDuration = entry.renderStart ? entry.renderStart - entry.startTime : entry.duration;
      info.renderDuration = entry.renderStart ? (entry.startTime + entry.duration) - entry.renderStart: 0;
      info.preLayoutDuration =  entry.styleAndLayoutStart ? entry.styleAndLayoutStart - entry.renderStart : 0;
      info.styleAndLayoutDuration = entry.styleAndLayoutStart ? (entry.startTime + entry.duration) - entry.styleAndLayoutStart : 0
      // styleAndLayoutDuration also includes paint. Newer Chrome versions
      // give style and layout one by one.
      info.styleDuration = entry.styleDuration;
      info.layoutDuration = entry.layoutDuration;
      
      info.scripts = [];
      for (let script of entry.scripts) {
        const s = {};
        // startTime + duration make per-script attribution possible:
        // without them a frame's blocking can only be credited to
        // every script that ran in it.
        s.startTime = script.startTime;
        s.duration = script.duration;
        // executionStart - startTime is queue/compile delay before the
        // script ran; pauseDuration separates "computed the whole time"
        // from "sat in a sync pause" (alert, sync XHR).
        s.executionStart = script.executionStart;
        s.pauseDuration = script.pauseDuration;
        s.forcedStyleAndLayoutDuration = script.forcedStyleAndLayoutDuration;
        s.forcedStyleDuration = script.forcedStyleDuration;
        s.forcedLayoutDuration = script.forcedLayoutDuration;
        s.invoker = script.invoker;
        s.invokerType = script.invokerType;
        s.sourceFunctionName = script.sourceFunctionName;
        s.sourceURL = script.sourceURL;
        s.sourceCharPosition = script.sourceCharPosition;
        s.windowAttribution = script.windowAttribution;
        info.scripts.push(s);
      }
      relevantLoadEntries.push(info);
    }
    return relevantLoadEntries;
  }
})();
