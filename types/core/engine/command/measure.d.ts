/**
 * A measurement tool for browser-based metrics, handling various aspects
 * of metric collection including navigation, video recording, and data collection.
 *
 * @class
 * @hideconstructor
 */
export class Measure {
    constructor({ browser, index, pageCompleteCheck, result, engineDelegate, storageManager, videos, scriptsByCategory, asyncScriptsByCategory, postURLScripts, context, screenshotManager, options }: {
        browser: any;
        index: any;
        pageCompleteCheck: any;
        result: any;
        engineDelegate: any;
        storageManager: any;
        videos: any;
        scriptsByCategory: any;
        asyncScriptsByCategory: any;
        postURLScripts: any;
        context: any;
        screenshotManager: any;
        options: any;
    });
    /**
     * @private
     */
    private browser;
    /**
     * @private
     */
    private pageCompleteCheck;
    /**
     * @private
     */
    private index;
    /**
     * @private
     */
    private result;
    /**
     * @private
     */
    private engineDelegate;
    /**
     * @private
     */
    private options;
    /**
     * @private
     */
    private storageManager;
    /**
     * @private
     */
    private scriptsByCategory;
    /**
     * @private
     */
    private asyncScriptsByCategory;
    /**
     * @private
     */
    private postURLScripts;
    /**
     * @private
     */
    private context;
    /**
     * @private
     */
    private numberOfMeasuredPages;
    /**
     * @private
     */
    private numberOfVisitedPages;
    /**
     * @private
     */
    private areWeMeasuring;
    /**
     * @private
     */
    private testedURLs;
    /**
     * @private
     */
    private tcpDump;
    /**
     * @private
     */
    private measureVideo;
    /**
     * @private
     */
    private screenshots;
    /**
     * Have a consistent way of adding an error
     * @private
     */
    private _error;
    /**
     * Have a consistent way of adding an failure
     * @private
     */
    private _failure;
    /**
     * Navigates to a specified URL and handles additional setup for the first page visit.
     *
     * This function is responsible for setting up the browser with necessary configurations and
     * navigating to the URL. It also waits for the page
     * to load completely based on configured page completion check.
     *
     * @async
     * @private
     * @param {string} url - The URL to navigate to.
     * @throws {Error} Throws an error if navigation or setup fails.
     * @returns {Promise<void>} A promise that resolves when the navigation and setup are complete.
     */
    private _navigate;
    /**
     * Starts the measurement process for a given URL or an alias.
     *
     * It supports starting measurements by either directly providing a URL or using an alias.
     * If a URL is provided, it navigates to that URL and performs the measurement.
     * If an alias is provided, or no URL is available, it sets up the environment for a user-driven navigation.
     *
     * @async
     * @example
     * await commands.measure.start('https://www.example.org');
     * // Or start the measurement and click on a link
     * await commands.measure.start();
     * await commands.click.byLinkTextAndWait('Documentation');
     * // Remember to stop the measurements if you do not provide a URL
     * await commands.measure.stop();
     * @param {string} urlOrAlias - The URL to navigate to, or an alias representing the test.
     * @param {string} [optionalAlias] - An optional alias that can be used if the first parameter is a URL.
     * @throws {Error} Throws an error if navigation fails or if there are issues in the setup process.
     * @returns {Promise<void>} A promise that resolves when the start process is complete, or rejects if there are errors.
     */
    start(urlOrAlias: string, optionalAlias?: string): Promise<void>;
    /**
     * A system dialog or another app in front of the browser can stop the
     * browser from painting, which gives wrong metrics without any error.
     * @private
     */
    private _verifyBrowserInForeground;
    /**
     * Stop the current measurement and mark it as a failure. This stop function will not measure anything on a page. This is useful if you need to stop a measurement in a (try) catch and you
     * know something has failed.
     *
     * @async
     * @param {string} errorMessage - The message about the error. This will end up on the HTML report for sitespeed.io so give it a good message so you know what's gone wrong.
     * @returns {Promise<void>} A promise that resolves when the stop process has completed.
     * @since 21.2.0
     */
    stopAsError(errorMessage: string): Promise<void>;
    /**
     * @private
     */
    private setClick;
    _click: any;
    /**
     * Starts a measurement, clicks on an element matching the given CSS selector,
     * waits for the page complete check, and stops the measurement. This is
     * a shortcut for the common pattern of measure.start/click/measure.stop.
     *
     * @async
     * @param {string} alias - The friendly name for this measurement.
     * @param {string} selector - The CSS selector of the element to click.
     * @returns {Promise<unknown>} A promise that resolves with the collected metrics data.
     * @throws {Error} Throws an error if the element is not found or the measurement fails.
     */
    clickAndMeasure(alias: string, selector: string): Promise<unknown>;
    /**
     * Stops the measurement process, collects metrics, and handles any post-measurement tasks.
     * It finalizes the URL being tested, manages any URL-specific metadata, stops any ongoing video recordings,
     * and initiates the data collection process.
     *
     * @async
     * @param {string} testedStartUrl - The URL that was initially tested. If not provided, it will be obtained from the browser.
     * @throws {Error} Throws an error if there are issues in stopping the measurement or collecting data.
     * @returns {Promise<unknown>} A promise that resolves with the collected metrics data.
     */
    stop(testedStartUrl: string): Promise<unknown>;
    visualElementsBeforeVideoStop: any;
    /**
     * @private
     */
    private _resultForExtras;
    /**
     * Adds a custom metric to the current measurement result.
     * The metric will be attached to the page you measure now, or if no
     * measurement is running, to the latest tested page.
     * @param {string} name - The name of the metric.
     * @param {*} value - The value of the metric.
     * @throws {Error} Throws an error if called before a measurement cycle has started.
     */
    add(name: string, value: any): void;
    /**
     * Adds multiple custom metrics to the current measurement result.
     * This method accepts an object containing multiple key-value pairs representing different metrics.
     * The metric will be attached to the page you measure now, or if no
     * measurement is running, to the latest tested page.
     *
     * @param {Object} object - An object containing key-value pairs of metrics to add.
     * @throws {Error} Throws an error if called before a measurement cycle has started.
     */
    addObject(object: any): void;
    /**
     * @private
     */
    private _resolveAlias;
    /**
     * @private
     */
    private _attachVideoMetadata;
    /**
     * @private
     */
    private _collectBrowserScripts;
    /**
     * Get the visual elements while the video still records. Returns
     * undefined when Visual Metrics do not use them or the script fails, and
     * then the result from the other page scripts is used.
     * @private
     */
    private _getVisualElements;
    /**
     * @private
     */
    private _filterUserTimings;
    /**
     * @private
     */
    private _collectAndroidProcessTime;
    /**
     * @private
     */
    private _runPostURLScripts;
    /**
     * @private
     */
    private _collect;
}
//# sourceMappingURL=measure.d.ts.map