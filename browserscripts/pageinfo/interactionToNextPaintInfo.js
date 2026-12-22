(function () {
  // https://github.com/GoogleChrome/web-vitals/blob/main/src/lib/getLoadState.ts#L20

  function getLoadState(timestamp) {
    if (document.readyState === 'loading') {
      // If the `readyState` is 'loading' there's no need to look at timestamps
      // since the timestamp has to be the current time or earlier.
      return 'loading';
    } else {
      const navigationEntry = performance.getEntriesByType('navigation')[0];
      if (navigationEntry) {
        if (timestamp < navigationEntry.domInteractive) {
          return 'loading';
        } else if (
          navigationEntry.domContentLoadedEventStart === 0 ||
          timestamp < navigationEntry.domContentLoadedEventStart
        ) {
          // If the `domContentLoadedEventStart` timestamp has not yet been
          // set, or if the given timestamp is less than that value.
          return 'dom-interactive';
        } else if (
          navigationEntry.domComplete === 0 ||
          timestamp < navigationEntry.domComplete
        ) {
          // If the `domComplete` timestamp has not yet been
          // set, or if the given timestamp is less than that value.
          return 'dom-content-loaded';
        }
      }
    }
    // If any of the above fail, default to loaded. This could really only
    // happy if the browser doesn't support the performance timeline, which
    // most likely means this code would never run anyway.
    return 'complete';
  }

  // https://github.com/GoogleChrome/web-vitals/blob/main/src/lib/getSelector.ts#L24
  function getName(node) {
    const name = node.nodeName;
    return node.nodeType === 1
      ? name.toLowerCase()
      : name.toUpperCase().replace(/^#/, '');
  }

  function getSelector(node) {
    let sel = '';

    try {
      while (node && node.nodeType !== 9) {
        const el = node;
        const part = el.id
          ? '#' + el.id
          : getName(el) +
            (el.classList &&
            el.classList.value &&
            el.classList.value.trim() &&
            el.classList.value.trim().length
              ? '.' + el.classList.value.trim().replace(/\s+/g, '.')
              : '');
        if (sel.length + part.length > 100 - 1) return sel || part;
        sel = sel ? part + '>' + sel : part;
        if (el.id) break;
        node = el.parentNode;
      }
    } catch (err) {
      // Do nothing...
    }
    return sel;
  }

  // https://gist.github.com/karlgroves/7544592
  function getDomPath(el) {
    const stack = [];
    while (el.parentNode != null) {
      let sibCount = 0;
      let sibIndex = 0;
      for (let i = 0; i < el.parentNode.childNodes.length; i++) {
        let sib = el.parentNode.childNodes[i];
        if (sib.nodeName == el.nodeName) {
          if (sib === el) {
            sibIndex = sibCount;
          }
          sibCount++;
        }
      }
      if (el.hasAttribute && el.hasAttribute('id') && el.id != '') {
        stack.unshift(el.nodeName.toLowerCase() + '#' + el.id);
      } else if (sibCount > 1) {
        stack.unshift(el.nodeName.toLowerCase() + ':eq(' + sibIndex + ')');
      } else {
        stack.unshift(el.nodeName.toLowerCase());
      }
      el = el.parentNode;
    }

    return stack.slice(1);
  }

  // https://github.com/GoogleChrome/web-vitals/blob/main/src/onINP.ts
  const observer = new PerformanceObserver(list => {});
  observer.observe({type: 'event', buffered: true});
  observer.observe({type: 'first-input', buffered: true});
  const entries = observer.takeRecords();

  const MAX_INTERACTIONS_TO_CONSIDER = 10;
  const longestInteractionList = [];
  const longestInteractionMap = {};
  const seenInteractionIds = new Set();
  for (let entry of entries) {
    // web-vitals only counts entries the browser tagged as part of a
    // discrete interaction; bare events like a `pointerover` fired by
    // a stationary OS cursor get interactionId === 0 and must be
    // skipped. Without this guard automated runs report a synthetic
    // INP whenever the cursor happens to be over content as it paints.
    // See https://github.com/GoogleChrome/web-vitals/blob/main/src/lib/interactions.ts
    if (!entry.interactionId) continue;
    seenInteractionIds.add(entry.interactionId);
    var minLongestInteraction =
      longestInteractionList[longestInteractionList.length - 1];
    var existingInteraction = longestInteractionMap[entry.interactionId];
    if (
      existingInteraction ||
      longestInteractionList.length < MAX_INTERACTIONS_TO_CONSIDER ||
      entry.duration > minLongestInteraction.latency
    ) {
      if (existingInteraction) {
        existingInteraction.entries.push(entry);
        existingInteraction.latency = Math.max(
          existingInteraction.latency,
          entry.duration
        );
      } else {
        var interaction = {
          id: entry.interactionId,
          latency: entry.duration,
          entries: [entry]
        };
        longestInteractionMap[interaction.id] = interaction;
        longestInteractionList.push(interaction);
      }
      longestInteractionList.sort(function (a, b) {
        return b.latency - a.latency;
      });
      longestInteractionList
        .splice(MAX_INTERACTIONS_TO_CONSIDER)
        .forEach(function (i) {
          delete longestInteractionMap[i.id];
        });
    }
  }

  // The list is sorted longest first and web-vitals reports the p98
  // interaction, index floor(interactionCount / 50), so with fewer
  // than 50 interactions INP is the longest one.
  const interactionCount =
    performance.interactionCount || seenInteractionIds.size;
  const inp =
    longestInteractionList[
      Math.min(
        longestInteractionList.length - 1,
        Math.floor(interactionCount / 50)
      )
    ];
  if (inp) {
    const cleanedEntries = [];

    for (let entry of inp.entries) {
      cleanedEntries.push({
        id: entry.interactionId,
        latency: entry.duration,
        name: entry.name
      });
    }

    const longestEntry = inp.entries.sort((a, b) => {
      // Sort by: 1) duration (DESC), then 2) processing time (DESC)
      return (
        b.duration - a.duration ||
        b.processingEnd -
          b.processingStart -
          (a.processingEnd - a.processingStart)
      );
    })[0];
    let element = longestEntry.target;

    // INP ends at the next paint, but the content that the interaction
    // shows can paint later. Chrome tells when the largest one painted.
    let contentfulPaint;
    if (
      PerformanceObserver.supportedEntryTypes.includes(
        'interaction-contentful-paint'
      )
    ) {
      const icpObserver = new PerformanceObserver(list => {});
      icpObserver.observe({
        type: 'interaction-contentful-paint',
        buffered: true
      });
      const icp = icpObserver
        .takeRecords()
        .filter(entry => entry.interactionId === inp.id)
        .pop();
      const paint = icp && icp.largestContentfulPaint;
      if (paint) {
        contentfulPaint = {
          // The ICP startTime is the start of the interaction, which can be
          // before the start of the longest event (pointerdown before click)
          time: Number(
            (
              Math.max(paint.renderTime, paint.loadTime) - icp.startTime
            ).toFixed(0)
          ),
          size: paint.size,
          url: paint.url,
          element: getSelector(paint.element)
        };
      }
    }

    return {
      contentfulPaint,
      latency: inp.latency,
      entries: cleanedEntries,
      eventType: longestEntry.name,
      eventTime: longestEntry.startTime,
      eventTarget: getSelector(element),
      loadState: getLoadState(longestEntry.startTime),
      domPath: element ? getDomPath(element).join(' > ') : '',
      tagName: element ? element.tagName : '',
      className: element ? element.className : '',
      // A copy in a document without a window loads nothing: cloneNode() of an
      // <img> in a <picture> downloaded its fallback image after the test
      tag: element
        ? document.implementation.createHTMLDocument('').importNode(element, false)
            .outerHTML
        : ''
    };
  }
})({});
