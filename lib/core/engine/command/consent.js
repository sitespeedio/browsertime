import { giveConsentOnPage } from '../../../support/consent.js';

/**
 * Accept or reject the cookie consent on the page that is open. It uses
 * the API or the button of the most common consent platforms, and else a
 * button with a known text. Before you measure, clear the cache but keep
 * the cookies, to measure with a cold cache, and go to a blank page, so the
 * video does not start with the page that is open.
 *
 * @class
 * @hideconstructor
 * @example
 * await commands.navigate('https://www.example.com/');
 * await commands.consent.accept();
 * await commands.cache.clearKeepCookies();
 * await commands.navigate('data:text/html;charset=utf-8,<html><body></body></html>');
 * await commands.measure.start('https://www.example.com/');
 */
export class Consent {
  constructor(browser) {
    /**
     * @private
     */
    this.browser = browser;
  }

  /**
   * Accept the cookie consent on the page that is open.
   *
   * @async
   * @returns {Promise<string>} How the consent was given, or an empty string if the page had no consent that Browsertime knows.
   */
  async accept() {
    return giveConsentOnPage(this.browser, 'accept');
  }

  /**
   * Reject the cookie consent on the page that is open.
   *
   * @async
   * @returns {Promise<string>} How the consent was given, or an empty string if the page had no consent that Browsertime knows.
   */
  async reject() {
    return giveConsentOnPage(this.browser, 'reject');
  }
}
