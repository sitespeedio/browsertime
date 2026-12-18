(function() {
  // Container Timing needs a flag in Chrome and a pref in Firefox, and the
  // page must mark its containers with the containertiming attribute.
  // https://github.com/WICG/container-timing
  const supported = PerformanceObserver.supportedEntryTypes;
  if (!supported || supported.indexOf('container') === -1) {
    return;
  }
  const observer = new PerformanceObserver(list => {});
  observer.observe({ type: 'container', buffered: true });
  const entries = observer.takeRecords();
  if (entries.length === 0) {
    return;
  }

  // The browser gives a new entry each time something in the container
  // paints, so the last entry has the last paint and the latest size.
  const containers = {};
  for (let entry of entries) {
    containers[entry.identifier] = {
      firstRenderTime: Number(entry.firstRenderTime.toFixed(0)),
      lastRenderTime: Number(entry.startTime.toFixed(0)),
      size: entry.size,
      lastPaintedElement: entry.lastPaintedElement
        ? entry.lastPaintedElement.tagName
        : ''
    };
  }
  return containers;
})();
