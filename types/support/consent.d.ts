/**
 * Give cookie consent on the page that is open. Try again for some
 * seconds, because a consent platform often loads after the page.
 * @param {*} browser
 * @param {string} mode - accept or reject
 * @returns {Promise<string>} How the consent was given, or an empty string.
 */
export function giveConsentOnPage(browser: any, mode: string): Promise<string>;
/**
 * Give the browser a profile folder that a new browser session can use
 * again. Then the consent can have its own session, and the test starts
 * without the connections and the DNS cache of the consent session.
 * @returns {Promise<{options: object, dir?: string}|undefined>} The options
 * for the browser and the folder to remove after the iteration, or
 * undefined when the consent cannot have its own session.
 */
export function withConsentProfile(options: any, url: any): Promise<{
    options: object;
    dir?: string;
} | undefined>;
/**
 * Load the URL and give cookie consent in a browser session of its own.
 * The cookies stay in the profile for the next session of the test.
 * @returns {Promise<string>} How the consent was given, or an empty string.
 */
export function consentInOwnSession(baseDir: any, options: any, pageCompleteCheck: any, url: any): Promise<string>;
/**
 * Load the URL, give cookie consent and clear the cache but keep the
 * cookies, so the measured page has the consent and a cold cache.
 * @returns {Promise<string|undefined>} How the consent was given, an empty
 * string if it was not found, or undefined if the browser cannot do it.
 */
export function consent(browser: any, engineDelegate: any, pageCompleteCheck: any, options: any, url: any, commands: any): Promise<string | undefined>;
//# sourceMappingURL=consent.d.ts.map