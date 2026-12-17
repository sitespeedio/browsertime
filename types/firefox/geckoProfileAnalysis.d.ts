export function findPageThread(profile: any, url: any): {
    thread: any;
    startTime: any;
    samples: any;
};
/**
 * Analyse the main thread of the tested page in a Gecko profile.
 * @param {Object} profile - The profile as written by the Gecko profiler.
 * @param {string} url - The tested URL.
 * @param {number} timeOrigin - performance.timeOrigin of the page, so the
 *   times are in ms from the navigation start like the other metrics.
 * @returns {Object|undefined} categories, urls and longTasks, or undefined
 *   when the profile has no thread for the page.
 */
export function analyzeGeckoProfile(profile: any, url: string, timeOrigin: number): any | undefined;
//# sourceMappingURL=geckoProfileAnalysis.d.ts.map