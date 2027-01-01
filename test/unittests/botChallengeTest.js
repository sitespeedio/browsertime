import test from 'ava';
import { getBotChallenge } from '../../lib/support/botChallenge.js';

test('A Cloudflare challenge is found', t => {
  t.is(
    getBotChallenge({ 'cf-mitigated': 'challenge', server: 'cloudflare' }),
    'Cloudflare'
  );
});

test('A page from Cloudflare without a challenge is OK', t => {
  t.is(
    getBotChallenge({ server: 'cloudflare', 'cf-ray': 'a7320671786fc29d' }),
    undefined
  );
  t.is(getBotChallenge(), undefined);
});
