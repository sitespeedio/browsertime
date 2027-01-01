import test from 'ava';
import { addMissingFirefoxHarFields } from '../../lib/firefox/harFixes.js';

function entry(url, status, headers, bodySize, headersSize) {
  return {
    request: { url },
    response: {
      status,
      headers: Object.entries(headers).map(([name, value]) => ({
        name,
        value
      })),
      content: { mimeType: 'text/css', size: 0 },
      redirectURL: '',
      bodySize,
      headersSize
    }
  };
}

function fix(...entries) {
  return addMissingFirefoxHarFields({ log: { entries } }).log.entries;
}

test('A redirect gets the redirect URL from the location header', t => {
  const [absolute, relative, notRedirect] = fix(
    entry('https://a.com/', 301, { Location: 'https://a.com/en' }, 756, 756),
    entry('https://a.com/x', 302, { location: '/y?z=1' }, 500, 500),
    entry('https://a.com/ok', 200, { location: '/y' }, 500, 400)
  );
  t.is(absolute.response.redirectURL, 'https://a.com/en');
  t.is(relative.response.redirectURL, 'https://a.com/y?z=1');
  t.is(notRedirect.response.redirectURL, '');
});

test('An uncompressed response gets the body size as content size', t => {
  const [plain, compressed, unknownHeaders, redirect] = fix(
    entry('https://a.com/main.css', 200, {}, 299_339, 529),
    entry('https://a.com/app.js', 200, { 'Content-Encoding': 'br' }, 9965, 772),
    entry('https://a.com/b.css', 200, {}, 1000, -1),
    entry('https://a.com/', 301, { location: '/en' }, 756, 756)
  );
  t.is(plain.response.content.size, 298_810);
  t.is(compressed.response.content.size, 0);
  t.is(unknownHeaders.response.content.size, 0);
  t.is(redirect.response.content.size, 0);
});

test('A content size from Firefox is kept', t => {
  const e = entry('https://a.com/main.css', 200, {}, 1000, 100);
  e.response.content.size = 5000;
  t.is(fix(e)[0].response.content.size, 5000);
});
