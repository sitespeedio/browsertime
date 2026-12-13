// The text cursor in a focused field, for example a search box with
// autofocus, blinks for as long as the video records. Visual Metrics sees
// each blink as a change, so Last Visual Change became the end of the
// recording. The cursor is drawn by the browser and is not page content, so
// hide it while we record. A constructed style sheet adds no element to the
// page, so it cannot change selectors or layout.
const script = `() => {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync('* { caret-color: transparent !important; }');
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}`;

/**
 * Hide the cursor when we record a video, unless
 * --videoParams.hideTextCursor is false. sitespeed.io does not get the
 * defaults from the browsertime CLI, so a missing value means hide, and it
 * sends an option it does not know as a string, so "false" also turns it off.
 */
export function shouldHideTextCursor(options) {
  return (
    !!(options.visualMetrics || options.video) &&
    String(options.videoParams?.hideTextCursor) !== 'false'
  );
}

// Chrome runs a statement on each new document
export const hideTextCursorStatement = `(${script})();`;

// Firefox (WebDriver BiDi) runs a function on each new document
export const hideTextCursorFunction = script;
