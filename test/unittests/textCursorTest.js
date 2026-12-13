import test from 'ava';
import { shouldHideTextCursor } from '../../lib/video/textCursor.js';

test('Hides the text cursor when we record a video', t => {
  t.true(shouldHideTextCursor({ visualMetrics: true, videoParams: {} }));
  t.true(shouldHideTextCursor({ video: true, videoParams: {} }));
});

test('Hides the text cursor when the option is missing, as from sitespeed.io', t => {
  t.true(shouldHideTextCursor({ visualMetrics: true }));
});

test('Keeps the text cursor without a video or when turned off', t => {
  t.false(shouldHideTextCursor({ videoParams: {} }));
  t.false(
    shouldHideTextCursor({
      visualMetrics: true,
      videoParams: { hideTextCursor: false }
    })
  );
  // sitespeed.io sends --browsertime.videoParams.hideTextCursor as a string
  t.false(
    shouldHideTextCursor({
      visualMetrics: true,
      videoParams: { hideTextCursor: 'false' }
    })
  );
});
