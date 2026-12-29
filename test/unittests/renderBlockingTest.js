import test from 'ava';
import { getRenderBlocking } from '../../lib/chrome/webdriver/traceUtilities.js';

function request(url, frame, renderBlocking) {
  return {
    cat: 'devtools.timeline',
    name: 'ResourceSendRequest',
    args: { data: { url, frame, renderBlocking } }
  };
}

test('keeps only the render blocking requests of the main frame', async t => {
  const { renderBlockingInfo } = await getRenderBlocking({
    traceEvents: [
      {
        name: 'TracingStartedInBrowser',
        pid: 1,
        args: {
          data: {
            frames: [
              { frame: 'MAIN', processId: 1 },
              { frame: 'IFRAME', parent: 'MAIN', processId: 2 }
            ]
          }
        }
      },
      {
        ph: 'M',
        cat: '__metadata',
        name: 'thread_name',
        pid: 1,
        tid: 1,
        args: { name: 'CrRendererMain' }
      },
      request('https://example.com/main.css', 'MAIN', 'blocking'),
      request('https://ads.example.org/ad.js', 'IFRAME', 'blocking')
    ]
  });
  t.deepEqual(renderBlockingInfo, {
    'https://example.com/main.css': 'blocking'
  });
});
