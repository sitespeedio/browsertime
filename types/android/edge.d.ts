/**
 * Edge on Android needs more than Chromedriver gives it to start with no data.
 * Chromedriver clears the data and starts Edge without a URL. Edge then shows
 * its new tab page on top of the tab, and does not paint the page that we
 * measure in that tab. Clearing the data also removes the notification
 * permission, and Edge asks for it on top of the page. Browsertime therefore
 * clears the data, gives the permission and opens a page once, so Edge saves a
 * normal tab. Chromedriver keeps that data and Edge opens that tab when it
 * starts.
 */
export class AndroidEdge {
    static isConfigured(browserOptions: any): boolean;
    constructor(options: any);
    android: Android;
    startWithCleanProfile(): Promise<void>;
}
import { Android } from './index.js';
//# sourceMappingURL=edge.d.ts.map