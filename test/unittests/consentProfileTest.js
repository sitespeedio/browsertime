import test from 'ava';
import { rm } from 'node:fs/promises';
import { withConsentProfile } from '../../lib/support/consent.js';

const url = 'https://www.sitespeed.io/';

test('No profile without consent or for a script', async t => {
  t.is(await withConsentProfile({ browser: 'chrome' }, url), undefined);
  t.is(
    await withConsentProfile(
      { browser: 'chrome', consent: 'accept' },
      'test.mjs'
    ),
    undefined
  );
  t.is(
    await withConsentProfile({ browser: 'safari', consent: 'accept' }, url),
    undefined
  );
});

test('Chrome and Edge get a user data dir in the Chrome args', async t => {
  for (const browser of ['chrome', 'edge']) {
    const profile = await withConsentProfile(
      { browser, consent: 'accept', chrome: { args: ['--no-sandbox'] } },
      url
    );
    t.deepEqual(profile.options.chrome.args, [
      '--no-sandbox',
      `--user-data-dir=${profile.dir}`
    ]);
    await rm(profile.dir, { recursive: true });
  }
});

test('Firefox gets a profile folder', async t => {
  const profile = await withConsentProfile(
    { browser: 'firefox', consent: 'reject' },
    url
  );
  t.deepEqual(profile.options.firefox.args, ['-profile', profile.dir]);
  await rm(profile.dir, { recursive: true });
});

test('Keep the profile that the user gave', async t => {
  const options = {
    browser: 'chrome',
    consent: 'accept',
    chrome: { args: '--user-data-dir=/tmp/mine' }
  };
  const profile = await withConsentProfile(options, url);
  t.is(profile.options, options);
  t.is(profile.dir, undefined);
});
