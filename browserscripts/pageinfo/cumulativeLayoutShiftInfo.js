(function() {
  // https://gist.github.com/karlgroves/7544592
    function getDomPath(el) {
        const stack = [];
        while ( el.parentNode != null ) {
          let sibCount = 0;
          let sibIndex = 0;
          for ( let i = 0; i < el.parentNode.childNodes.length; i++ ) {
            let sib = el.parentNode.childNodes[i];
            if ( sib.nodeName == el.nodeName ) {
              if ( sib === el ) {
                sibIndex = sibCount;
              }
              sibCount++;
            }
          }
          // A class tells more than a position: div.mw-page-container
          // instead of div:eq(3)
          const className = el.getAttribute ? (el.getAttribute('class') || '').trim().split(/\s+/)[0] : '';
          if ( el.hasAttribute && el.hasAttribute('id') && el.id != '' ) {
            stack.unshift(el.nodeName.toLowerCase() + '#' + el.id);
          } else if ( className ) {
            stack.unshift(el.nodeName.toLowerCase() + '.' + className);
          } else if ( sibCount > 1 ) {
            stack.unshift(el.nodeName.toLowerCase() + ':eq(' + sibIndex + ')');
          } else {
            stack.unshift(el.nodeName.toLowerCase());
          }
          el = el.parentNode;
        }
      
        return stack.slice(1);
      }

    // The place and size of the element in the viewport, in CSS pixels
    function toRect(rect) {
      return {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        width: Math.round(rect.width),
        height: Math.round(rect.height)
      };
    }

    const supported = PerformanceObserver.supportedEntryTypes;
    if (!supported || supported.indexOf('layout-shift') === -1) {
      return;
    }
    // See https://web.dev/layout-instability-api
    const observer = new PerformanceObserver(list => {});
    // The shifts of the worst session, the one that gives the CLS score
    let worstSession = [];
    let worstScore = 0;
    let current = []; 
    let curr = 0; 
    let firstTs = Number.NEGATIVE_INFINITY; 
    let prevTs = Number.NEGATIVE_INFINITY;
    observer.observe({ type: 'layout-shift', buffered: true });
    const list = observer.takeRecords();
    for (let entry of list) {
      if (entry.hadRecentInput) {
        continue;
      } 

      if (entry.startTime - firstTs > 5000 || entry.startTime - prevTs > 1000) {
        firstTs = entry.startTime;
        curr = 0;
        current = []; 
      }
      prevTs = entry.startTime;
      curr += entry.value;
      if (curr > worstScore) {
        worstScore = curr;
        worstSession = current;
      }

      // rects has the place before and after the shift for each element in
      // domPath: an element that changed size probably caused the shift
      const scoreAndHTML = {score: entry.value, domPath: [], startTime: entry.startTime, tags: [], rects: []};
      for (let source of entry.sources) {
        try {
          if (source.node) {
            const html = getDomPath(source.node);
            // A copy in a document without a window loads nothing: cloneNode() of an
            // <img> in a <picture> downloaded its fallback image after the test
            const tag = document.implementation
              .createHTMLDocument('')
              .importNode(source.node, false);
            // Get everything before we push, so the lists stay parallel
            // also if one of them throws
            const rects = {
              previous: toRect(source.previousRect),
              current: toRect(source.currentRect)
            };
            scoreAndHTML.domPath.push(html.join( ' > '));
            scoreAndHTML.tags.push(tag.outerHTML);
            scoreAndHTML.rects.push(rects);
          }
        }
        catch(e) {}
      }
      current.push(scoreAndHTML);
      }
    return worstSession;
  })();
  