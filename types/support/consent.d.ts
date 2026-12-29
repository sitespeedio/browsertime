/**
 * Give cookie consent on the page that is open. Try again for some
 * seconds, because a consent platform often loads after the page.
 * @param {*} browser
 * @param {string} mode - accept or reject
 * @returns {Promise<string>} How the consent was given, or an empty string.
 */
export function giveConsentOnPage(browser: any, mode: string): Promise<string>;
/**
 * Load the URL, give cookie consent and clear the cache but keep the
 * cookies, so the measured page has the consent and a cold cache.
 * @returns {Promise<string|undefined>} How the consent was given, an empty
 * string if it was not found, or undefined if the browser cannot do it.
 */
export function consent(browser: any, engineDelegate: any, pageCompleteCheck: any, options: any, url: any, commands: any): Promise<string | undefined>;
//# sourceMappingURL=consent.d.ts.map