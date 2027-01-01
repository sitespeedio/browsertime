/**
 * Find out if a bot protection answered with a challenge instead of the
 * page. Then the metrics are for the challenge page, not for the site.
 * @param {object} headers - The response headers of the main document,
 * with lower case names.
 * @returns {string|undefined} The name of the bot protection, or undefined.
 */
export function getBotChallenge(headers = {}) {
  // Cloudflare sets this header on each challenge response
  if (/challenge/i.test(headers['cf-mitigated'] || '')) {
    return 'Cloudflare';
  }
}
