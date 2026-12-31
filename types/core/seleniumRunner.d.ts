/**
 * Wrapper for Selenium.
 * @class
 */
export class SeleniumRunner {
    constructor(baseDir: any, options: any);
    options: any;
    baseDir: any;
    browserRestartTries: any;
    /**
     * Start the browser. Will timout after
     * --timeouts.browserStart time. It will try to start the
     * browser X times.
     * @throws {BrowserError} if the browser can't start
     */
    start(): Promise<void>;
    tmpDir: string;
    driver: any;
    windowSize: string;
    extraWait(pageCompleteCheck: any): Promise<void>;
    /**
     * Wait for pageCompleteCheck to end before we return.
     * @param {string} pageCompleteCheck - JavaScript that checks if the page has finished loading
     * @throws {UrlLoadError}
     */
    _waitOnPageCompleteCheck(pageCompleteCheck: string, url: any): Promise<void>;
    /**
     * Load and and wait for pageCompleteCheck to end before we return.
     * @param {string} url -The URL that will be tested.
     * @param {string} pageCompleteCheck - JavaScript that checks if the page has finished loading
     * @throws {UrlLoadError}
     */
    loadAndWait(url: string, pageCompleteCheck: string, engine: any): Promise<any>;
    /**
     * Take a screenshot.
     *  @param {string} url -The URL that is tested for logging purposes
     *  @throws {BrowserError}
     */
    takeScreenshot(url: string): Promise<Buffer>;
    /**
     * Run a synchrously JavaScript with args.
     * @param {string} script - the actual script
     * @param {string} name - the name of the script (for logging)
     * @param {*} args - arguments to the script
     * @throws {BrowserError}
     */
    runScript(script: string, name: string, arguments_: any): Promise<any>;
    /**
     * Run synchronous privileged JavaScript with args.
     * @param {string} script - the actual script
     * @param {string} name - the name of the script (for logging)
     * @param {*} args - arguments to the script
     * @throws {BrowserError}
     */
    runPrivilegedScript(script: string, name: string, arguments_: any): Promise<any>;
    /**
     * Run a asynchrously JavaScript.
     * @param {string} script - the actual script
     * @param {string} name - the name of the script (for logging)
     * @param {*} args - arguments to the script
     * @throws {BrowserError}
     */
    runAsyncScript(script: string, name: string, arguments_: any): Promise<any>;
    /**
     * Run asynchronous privileged JavaScript with args.
     * @param {string} script - the actual script
     * @param {string} name - the name of the script (for logging)
     * @param {*} args - arguments to the script
     * @throws {BrowserError}
     */
    runPrivilegedAsyncScript(script: string, name: string, arguments_: any): Promise<any>;
    /**
     * Get logs from the browser.
     * @param {*} logType
     * @throws {BrowserError}
     */
    getLogs(logType: any): Promise<any>;
    /**
     * Stop the driver/browser.
     * @throws {BrowserError}
     */
    stop(): Promise<any>;
    removeTmpDir(): Promise<void>;
    /**
     *
     * Scripts should be valid statements or IIFEs '(function() {...})()' that can run
     * on their own in the browser console. Prepend with 'return' to return result of statement to Browsertime.
     * @param {*} script - the script
     * @param {boolean} isAsync - is the script synchrously or async?
     * @param {*} name - the name of the script
     * @param {[String]} requires - the requirements for executing the script
     */
    runScriptFromCategory(script: any, isAsync: boolean, name: any, requires: [string]): Promise<any>;
    /**
     * Get the driver from Selenium.
     */
    getDriver(): any;
    /**
     * Run scripts by category.
     * @param {*} scriptsByCategory
     * @param {boolean} isAsync - is the script synchrously or async?
     */
    runScripts(scriptsByCategory: any, isAsync: boolean): Promise<{}>;
    /**
     * Run scripts in category.
     * @param {*} category
     * @param {boolean} isAsync - is the script synchrously or async?
     */
    runScriptInCategory(category: any, isAsync: boolean): Promise<{}>;
}
//# sourceMappingURL=seleniumRunner.d.ts.map