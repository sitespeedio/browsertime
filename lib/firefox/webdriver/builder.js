import { platform } from 'node:os';
import {
  ServiceBuilder,
  Options,
  Channel
} from 'selenium-webdriver/firefox.js';
import { getLogger } from '@sitespeed.io/log';
import { pac, manual } from 'selenium-webdriver/proxy.js';
import { defaultFirefoxPreferences } from '../settings/firefoxPreferences.js';
import { disableSafeBrowsingPreferences } from '../settings/disableSafeBrowsingPreferences.js';
import { disableTrackingProtectionPreferences } from '../settings/disableTrackingProtectionPreferences.js';
import { toArray, pick, isEmpty, getProperty } from '../../support/util.js';
import { getFirefoxAppDir, isAndroidConfigured } from '../../android/index.js';
import { getViewPort } from '../../support/getViewPort.js';
const log = getLogger('browsertime.firefox');

export async function configureBuilder(builder, baseDir, options) {
  // Here we configure everything that we need to start Firefox
  const firefoxConfig = options.firefox || {};

  let geckodriverPath = getProperty(firefoxConfig, 'geckodriverPath');
  if (!geckodriverPath) {
    const geckodriver = await import('@sitespeed.io/geckodriver');
    geckodriverPath = await geckodriver.default.ensureBinPath();
  }

  const serviceBuilder = new ServiceBuilder(geckodriverPath);
  // Selenium connects to the first IPv4 address on the loopback interface,
  // which is not always 127.0.0.1. The driver listens on 127.0.0.1.
  // See https://github.com/sitespeedio/browsertime/issues/1820
  serviceBuilder.setHostname('127.0.0.1');
  if (options.verbose >= 2) {
    // This echoes the output from geckodriver to the console.
    serviceBuilder.setStdio('inherit');
    // TODO: serviceBuilder.loggingTo(`${baseDir}/geckodriver.log`);
    if (options.verbose >= 3) {
      serviceBuilder.enableVerboseLogging(true);
    }
  }

  // https://firefox-source-docs.mozilla.org/testing/geckodriver/Flags.html
  let geckodriverArguments = getProperty(firefoxConfig, 'geckodriverArgs');
  if (geckodriverArguments) {
    if (!Array.isArray(geckodriverArguments))
      geckodriverArguments = [geckodriverArguments];
    for (let argument of geckodriverArguments) {
      serviceBuilder.addArguments(argument);
    }
  }

  serviceBuilder.addArguments('--allow-system-access');

  builder.setFirefoxService(serviceBuilder);

  // Desktop Firefox has the same minimum window width as Chrome, but no
  // mobile emulation. See https://github.com/sitespeedio/browsertime/issues/1222
  const viewPort = getViewPort(options);
  const [viewPortWidth] = viewPort ? viewPort.split('x').map(Number) : [];
  if (viewPortWidth < 500) {
    log.warn(
      'Requested viewport %s — desktop Firefox enforces a minimum window width of about 500px and will silently use a wider window, so the page is laid out wider than you asked for. To test smaller viewports, use Chrome with mobile emulation.',
      viewPort
    );
  }

  const ffOptions = new Options();

  const profileTemplate = getProperty(firefoxConfig, 'profileTemplate');
  if (profileTemplate) {
    log.info('Using profile %s', getProperty(firefoxConfig, 'profileTemplate'));
    ffOptions.setProfile(getProperty(firefoxConfig, 'profileTemplate'));
  }

  if (options.userAgent) {
    ffOptions.setPreference('general.useragent.override', options.userAgent);
  }

  if (firefoxConfig.collectMozLog) {
    if (isAndroidConfigured(options)) {
      // Firefox on the phone does not get the environment of this process.
      ffOptions.firefoxOptions_().env = {
        ...ffOptions.firefoxOptions_().env,
        MOZ_LOG: firefoxConfig.setMozLog,
        MOZ_LOG_FILE: `${getFirefoxAppDir(firefoxConfig)}/moz_log.txt`
      };
    } else {
      process.env.MOZ_LOG = firefoxConfig.setMozLog;
      process.env.MOZ_LOG_FILE = `${baseDir}/moz_log.txt`;
    }
  }

  // Output the window recorder image frames to a base directory.
  // This pref expects a trailing slash.
  if (firefoxConfig.windowRecorder) {
    if (isAndroidConfigured(options)) {
      // Since Android 11 Firefox can only write the frames in its app folder.
      ffOptions.setPreference(
        'layers.windowrecording.path',
        `${getFirefoxAppDir(firefoxConfig)}/`
      );
    } else {
      ffOptions.setPreference('layers.windowrecording.path', `${baseDir}/`);
    }
  }

  if (firefoxConfig.noDefaultPrefs) {
    log.info('Skip setting default preferences for Firefox');
  } else {
    for (const pref of Object.keys(defaultFirefoxPreferences)) {
      ffOptions.setPreference(pref, defaultFirefoxPreferences[pref]);
    }
  }

  if (firefoxConfig.disableSafeBrowsing) {
    for (const pref of Object.keys(disableSafeBrowsingPreferences)) {
      ffOptions.setPreference(pref, disableSafeBrowsingPreferences[pref]);
    }
  }

  if (firefoxConfig.disableTrackingProtection) {
    for (const pref of Object.keys(disableTrackingProtectionPreferences)) {
      ffOptions.setPreference(pref, disableTrackingProtectionPreferences[pref]);
    }
  }

  if (options.debug) {
    ffOptions.addArguments('--devtools');
    // Mozilla use detach to make sure you can inspect the browser
    ffOptions.setPreference('detach', true);
  }

  if (options.extension) {
    const extensions = Array.isArray(options.extension)
      ? options.extension
      : [options.extension];
    for (const extension of extensions) {
      ffOptions.addExtensions(extension);
    }
  }

  ffOptions.setPreference('devtools.chrome.enabled', true);

  const userPrefs = toArray(firefoxConfig.preference);
  log.debug('Set Firefox preference %j', userPrefs);
  for (const pref of userPrefs) {
    const name = pref.slice(0, Math.max(0, pref.indexOf(':')));
    let value = pref.slice(pref.indexOf(':') + 1);
    if (value === 'false') {
      ffOptions.setPreference(name, false);
    } else if (value === 'true') {
      ffOptions.setPreference(name, true);
      // eslint-disable-next-line unicorn/prefer-number-properties
    } else if (isNaN(value)) {
      ffOptions.setPreference(name, value);
    } else {
      ffOptions.setPreference(name, Number(value));
    }
  }

  let firefoxTypes = [
    getProperty(firefoxConfig, 'binaryPath') ?? undefined,
    getProperty(firefoxConfig, 'nightly') ? Channel.NIGHTLY : undefined,
    getProperty(firefoxConfig, 'beta') ? Channel.BETA : undefined,
    getProperty(firefoxConfig, 'developer') ? Channel.AURORA : undefined
  ];

  firefoxTypes = firefoxTypes.filter(function (n) {
    return n !== undefined;
  });

  // Do not set binary when using Android
  // https://bugzilla.mozilla.org/show_bug.cgi?id=1751196

  if (!isAndroidConfigured(options)) {
    // Fix for https://github.com/sitespeedio/browsertime/issues/2041
    if (platform() === 'darwin') {
      if (
        !firefoxConfig.binaryPath &&
        !firefoxConfig.nightly &&
        !firefoxConfig.beta &&
        !firefoxConfig.developer
      ) {
        ffOptions.setBinary('/Applications/Firefox.app/Contents/MacOS/firefox');
      } else if (firefoxConfig.nightly) {
        ffOptions.setBinary(
          '/Applications/Firefox Nightly.app/Contents/MacOS/firefox'
        );
      } else if (firefoxConfig.beta) {
        ffOptions.setBinary(
          '/Applications/Firefox Nightly.app/Contents/MacOS/firefox'
        );
      } else if (firefoxConfig.developer) {
        ffOptions.setBinary(
          '/Applications/FirefoxDeveloperEdition.app/Contents/MacOS/firefox'
        );
      } else if (firefoxConfig.binaryPath) {
        ffOptions.setBinary(firefoxConfig.binaryPath);
      }
    } else {
      // See https://github.com/sitespeedio/browsertime/issues/2041
      ffOptions.setBinary(
        firefoxTypes.length > 0 ? firefoxTypes[0] : Channel.RELEASE
      );
    }
  }

  ffOptions.addArguments('-no-remote');

  ffOptions.enableBidi();

  if (firefoxConfig.args) {
    ffOptions.addArguments(firefoxConfig.args);
  }

  const environments = toArray(firefoxConfig.env);
  ffOptions.firefoxOptions_().env = ffOptions.firefoxOptions_().env || {};
  for (const environment of environments) {
    const name = environment.slice(0, Math.max(0, environment.indexOf('=')));
    const value = environment.slice(environment.indexOf('=') + 1);
    if (isAndroidConfigured(options)) {
      ffOptions.firefoxOptions_().env[name] = value;
    } else {
      process.env[name] = value;
    }
  }

  if (options.headless) {
    ffOptions.addArguments('-headless');
  }

  if (firefoxConfig.acceptInsecureCerts) {
    builder.getCapabilities().set('acceptInsecureCerts', true);
  }

  builder
    .getCapabilities()
    .set(
      'pageLoadStrategy',
      getProperty(options, 'pageLoadStrategy', 'normal')
    );

  if (isAndroidConfigured(options)) {
    // Monkey patch to avoid changing `selenium-webdriver` before the
    // corresponding `geckodriver` functionality has been replaced:
    // see this [Firefox bug](https://bugzilla.mozilla.org/show_bug.cgi?id=1525126)
    // currently under review.
    const android = firefoxConfig.android;
    if (android && android.package) {
      ffOptions.firefoxOptions_().androidPackage = android.package;
      if (android && android.activity) {
        ffOptions.firefoxOptions_().androidActivity = android.activity;
      }
    } else {
      ffOptions.firefoxOptions_().androidPackage = 'org.mozilla.firefox';
      ffOptions.firefoxOptions_().androidActivity =
        'org.mozilla.fenix.IntentReceiverActivity';
    }
    if (android && android.deviceSerial) {
      ffOptions.firefoxOptions_().androidDeviceSerial = android.deviceSerial;
    }

    // automationtest makes Firefox skip the onboarding screens, which else
    // show on each start with a new profile and block the test. Newer
    // geckodriver versions add it themselves, see geckodriver 0.37.1 CHANGES.
    ffOptions.firefoxOptions_().androidIntentArguments = [
      '-a',
      'android.intent.action.VIEW',
      '-d',
      'about:blank',
      '--ez',
      'automationtest',
      'true'
    ];

    if (android && android.intentArgument) {
      ffOptions.firefoxOptions_().androidIntentArguments = (
        ffOptions.firefoxOptions_().androidIntentArguments || []
      )
        // eslint-disable-next-line unicorn/prefer-spread
        .concat(...toArray(android.intentArgument));
    }
  }

  const proxyPacSettings = pick(options.proxy, ['pac']);

  if (!isEmpty(proxyPacSettings)) {
    builder.setProxy(pac(proxyPacSettings));
  }

  const proxySettings = pick(options.proxy, ['ftp', 'http', 'https', 'bypass']);

  if (!isEmpty(proxySettings)) {
    builder.setProxy(manual(proxySettings));
  }

  builder.setFirefoxOptions(ffOptions);

  // Snapshot every argument / preference / capability we just applied so it
  // can be surfaced in the result JSON for debugging — issue #1622. The
  // runner deep-merges options into a fresh container before this is called,
  // so iteration.js threads it back to the engine after browser.start().
  const ffInternals = ffOptions.firefoxOptions_();
  // On Linux the binary is a release channel, not a path
  let binary = ffInternals.binary;
  if (binary instanceof Channel) {
    try {
      binary = await binary.locate();
    } catch {
      binary = undefined;
    }
  }
  options.recordedBrowserSettings = {
    args: [...(ffInternals.args || [])],
    preferences: { ...ffInternals.prefs },
    binary,
    profile: ffInternals.profile,
    androidPackage: ffInternals.androidPackage,
    androidActivity: ffInternals.androidActivity
  };
}
