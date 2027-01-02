import { cp, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { By } from 'selenium-webdriver';
import { getLogger } from '@sitespeed.io/log';
import { SeleniumRunner } from '../core/seleniumRunner.js';
import { isAndroidConfigured } from '../android/index.js';
import { toArray } from './util.js';
const log = getLogger('browsertime');
const delay = ms => new Promise(res => setTimeout(res, ms));

/**
 * Runs in the page. Give consent with the API of a known consent
 * platform, else click a known button, else click a button with a
 * known text. Returns how the consent was given, or an empty string.
 * @param {string} mode - accept or reject
 */
function giveConsent(mode) {
  const accept = mode === 'accept';
  const w = globalThis;

  const apis = [
    [
      'OneTrust',
      () => (accept ? w.OneTrust.AllowAll() : w.OneTrust.RejectAll())
    ],
    [
      'Didomi',
      () =>
        accept ? w.Didomi.setUserAgreeToAll() : w.Didomi.setUserDisagreeToAll()
    ],
    [
      'Cookiebot',
      () => {
        // The API does not save the IAB TCF consent, so the dialog comes
        // back. Click the button instead.
        if (w.__tcfapi) {
          throw new Error('Cookiebot uses IAB TCF');
        }
        w.Cookiebot.submitCustomConsent(accept, accept, accept);
      }
    ],
    [
      'UC_UI',
      () =>
        (accept ? w.UC_UI.acceptAllConsents() : w.UC_UI.denyAllConsents()).then(
          () => w.UC_UI.closeCMP()
        )
    ],
    [
      'CookieInformation',
      () =>
        accept
          ? w.CookieInformation.submitAllCategories()
          : w.CookieInformation.declineAllCategories()
    ]
  ];
  for (const [name, give] of apis) {
    if (w[name]) {
      try {
        give();
        return `${name} API`;
      } catch {
        // The API is not ready, try the buttons
      }
    }
  }

  const selectors = accept
    ? [
        '#onetrust-accept-btn-handler',
        '.cmplz-accept',
        '#didomi-notice-agree-button',
        '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll',
        '#CybotCookiebotDialogBodyButtonAccept',
        '[data-testid="uc-accept-all-button"]',
        '.coi-banner__accept',
        '.cky-btn-accept',
        '.cmpboxbtnyes',
        '#truste-consent-button',
        '.qc-cmp2-summary-buttons button[mode="primary"]',
        '.fc-cta-consent'
      ]
    : [
        '#onetrust-reject-all-handler',
        '.cmplz-deny',
        '#didomi-notice-disagree-button',
        '#CybotCookiebotDialogBodyButtonDecline',
        '[data-testid="uc-deny-all-button"]',
        '#declineButton',
        '.cky-btn-reject',
        '.cmpboxbtnno',
        '#truste-consent-required',
        '.qc-cmp2-summary-buttons button[mode="secondary"]',
        '.fc-cta-do-not-consent'
      ];
  const texts = accept
    ? [
        'accept',
        'accept all',
        'accept all cookies',
        'accept cookies',
        'allow all',
        'allow all cookies',
        'i accept',
        'i agree',
        'accept additional cookies',
        'agree',
        'accept and continue',
        'agree and continue',
        'consent and continue',
        'godkänn alla',
        'godkänn alla cookies',
        'godkänn alla kakor',
        'godkänn kakor',
        'godkänn',
        'acceptera alla',
        'acceptera alla cookies',
        'acceptera',
        'tillåt alla',
        'tillåt alla cookies',
        'tillåt alla kakor',
        'jag godkänner',
        'ja, jag samtycker',
        'jag samtycker',
        'godkänn och fortsätt',
        'acceptera och fortsätt',
        'alle akzeptieren',
        'tout accepter',
        'accepter tout',
        'godta alle',
        'godta alle cookies',
        'godta',
        'aksepter alle',
        'aksepter',
        'godta og fortsett',
        'tillat alle',
        'accepter alle',
        'accepter alle cookies',
        'tillad alle',
        'accepter og fortsæt',
        'hyväksy kaikki',
        'hyväksy kaikki evästeet',
        'hyväksy',
        'hyväksy ja jatka',
        'alle cookies akzeptieren',
        'akzeptieren',
        'zustimmen',
        'alle zulassen',
        'zustimmen und weiter',
        'akzeptieren und weiter',
        'accepter',
        'accepter et fermer',
        "j'accepte",
        'j’accepte',
        'accepter et continuer',
        'accetta tutto',
        'accetta tutti',
        'accetta',
        'accetto',
        'accetta e continua',
        'aceptar todo',
        'aceptar todas',
        'aceptar',
        'aceptar y continuar',
        'aceitar tudo',
        'aceitar todos',
        'aceitar',
        'aceitar e continuar',
        'alles accepteren',
        'accepteren',
        'akkoord',
        'accepteren en doorgaan',
        'zaakceptuj wszystko',
        'akceptuj wszystko',
        'akceptuję',
        'akceptuję i przechodzę do serwisu',
        'przejdź do serwisu',
        'zezwól na wszystkie',
        'zaakceptuj i przejdź',
        'přijmout vše',
        'acceptă tot',
        'acceptă toate',
        'nõustun kõigi küpsistega',
        'přijmout všechny',
        'souhlasím',
        'nõustu kõigiga',
        'összes elfogadása',
        'elfogadom',
        'αποδοχή όλων',
        'αποδέχομαι',
        'приемам всички',
        'приемам',
        'prihvati sve',
        'prihvaćam',
        'prijať všetko',
        'súhlasím',
        'sprejmi vse',
        'sprejmem',
        'priimti visus',
        'sutinku',
        'pieņemt visus',
        'piekrītu',
        'acceptar-ho tot',
        'accepto',
        'tümünü kabul et',
        'kabul et'
      ]
    : [
        'deny',
        'i do not agree',
        'reject additional cookies',
        'decline',
        'reject all',
        'decline all',
        'deny all',
        'only necessary',
        'only necessary cookies',
        'avvisa alla',
        'avböj',
        'avböj alla',
        'neka alla',
        'neka kakor',
        'endast nödvändiga',
        'tillåt endast nödvändiga',
        'tillåt endast nödvändiga kakor',
        'endast nödvändiga cookies',
        'godkänn nödvändiga kakor',
        'nej, jag samtycker inte',
        'jag samtycker inte',
        'alle ablehnen',
        'tout refuser',
        'avvis alle',
        'avslå alle',
        'kun nødvendige',
        'afvis alle',
        'kun nødvendige cookies',
        'hylkää kaikki',
        'vain välttämättömät',
        'ablehnen',
        'nur notwendige',
        'refuser',
        'continuer sans accepter',
        'rifiuta tutto',
        'rifiuta',
        'rechazar todo',
        'rechazar',
        'rejeitar tudo',
        'rejeitar',
        'alles weigeren',
        'weigeren',
        'odrzuć wszystko',
        'odrzuć',
        'odmítnout vše',
        'respinge tot',
        'nõustun vajalike küpsistega',
        'odmítnout',
        'keeldu kõigist',
        'összes elutasítása',
        'elutasítom',
        'απόρριψη όλων',
        'отхвърляне на всички',
        'odbij sve',
        'odmietnuť všetko',
        'zavrni vse',
        'atmesti visus',
        'noraidīt visus',
        'rebutjar-ho tot',
        'tümünü reddet'
      ];

  // Consent dialogs can be in an open shadow root
  const roots = [w.document];
  const hosts = [];
  // The loop also reads the roots that it adds, so it finds a shadow root
  // inside another shadow root
  for (const root of roots) {
    for (const element of root.querySelectorAll('*')) {
      if (element.shadowRoot) {
        roots.push(element.shadowRoot);
        hosts.push(element);
      }
    }
  }

  for (const selector of selectors) {
    for (const root of roots) {
      // A page can have hidden copies of the dialog
      for (const button of root.querySelectorAll(selector)) {
        if (button.getClientRects().length > 0) {
          button.click();
          return `button ${selector}`;
        }
      }
    }
  }
  for (const root of roots) {
    for (const button of root.querySelectorAll(
      'button, a, [role="button"], input[type="button"], input[type="submit"]'
    )) {
      const text = (button.textContent || button.value || '')
        .replaceAll(/\s+/g, ' ')
        .trim()
        .toLowerCase();
      if (texts.includes(text) && button.getClientRects().length > 0) {
        button.click();
        return `button with the text "${text}"`;
      }
    }
  }
  // A button component, for example <my-button>Accept</my-button>, has the
  // text on the element and the button in its shadow root
  for (const host of hosts) {
    const text = (host.textContent || '')
      .replaceAll(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    const button = host.shadowRoot.querySelector('button, [role="button"]');
    if (button && texts.includes(text) && host.getClientRects().length > 0) {
      button.click();
      return `button with the text "${text}" in a component`;
    }
  }
  return '';
}

/**
 * Some consent platforms, for example Sourcepoint, show the dialog in an
 * iframe from another domain. Only the buttons work there.
 */
async function giveConsentInFrames(driver, script, mode) {
  const frames = await driver.findElements(
    By.css(
      'iframe[id*="sp_message"], iframe[src*="consent"], iframe[src*="cmp"], iframe[src*="privacy"], iframe[title*="onsent"], iframe[title*="ookie"]'
    )
  );
  for (const frame of frames) {
    try {
      await driver.switchTo().frame(frame);
      const given = await driver.executeScript(script, mode);
      if (given) {
        return `${given} in an iframe`;
      }
    } catch {
      // The frame is gone or not ready
    } finally {
      await driver.switchTo().defaultContent();
    }
  }
  return '';
}

/**
 * Give cookie consent on the page that is open. Try again for some
 * seconds, because a consent platform often loads after the page.
 * @param {*} browser
 * @param {string} mode - accept or reject
 * @returns {Promise<string>} How the consent was given, or an empty string.
 */
export async function giveConsentOnPage(browser, mode) {
  const script = `return (${giveConsent.toString()})(arguments[0]);`;
  let given = '';
  for (let tries = 0; tries < 10 && !given; tries++) {
    given =
      (await browser.runScript(script, 'COOKIE_CONSENT', mode)) ||
      (await giveConsentInFrames(browser.getDriver(), script, mode));
    if (!given) {
      await delay(500);
    }
  }
  if (given) {
    log.info('Gave cookie consent (%s) with the %s', mode, given);
    // Give the consent platform time to save its cookie
    await delay(1500);
  } else {
    log.info('Found no cookie consent');
  }
  return given;
}

/**
 * Give the browser a profile folder that a new browser session can use
 * again. Then the consent can have its own session, and the test starts
 * without the connections and the DNS cache of the consent session.
 * @returns {Promise<{options: object, dir?: string}|undefined>} The options
 * for the browser and the folder to remove after the iteration, or
 * undefined when the consent cannot have its own session.
 */
export async function withConsentProfile(options, url) {
  if (
    !options.consent ||
    !/^https?:\/\//.test(url) ||
    !['chrome', 'edge', 'firefox'].includes(options.browser) ||
    isAndroidConfigured(options)
  ) {
    return;
  }
  // Edge reads its arguments from the Chrome options
  const key = options.browser === 'firefox' ? 'firefox' : 'chrome';
  const browserOptions = options[key] || {};
  const args = toArray(browserOptions.args);
  // Use the profile that the user gave
  if (args.some(arg => arg.includes('user-data-dir') || arg === '-profile')) {
    return { options };
  }
  const dir = await mkdtemp(path.join(tmpdir(), 'browsertime-profile-'));
  const profile = { ...browserOptions };
  if (key === 'firefox') {
    // Geckodriver copies a template, but the test must use this folder
    if (profile.profileTemplate) {
      await cp(profile.profileTemplate, dir, { recursive: true });
      delete profile.profileTemplate;
    }
    profile.args = [...args, '-profile', dir];
  } else {
    profile.args = [...args, `--user-data-dir=${dir}`];
  }
  return { options: { ...options, [key]: profile }, dir };
}

/**
 * Load the URL and give cookie consent in a browser session of its own.
 * The cookies stay in the profile for the next session of the test.
 * @returns {Promise<string>} How the consent was given, or an empty string.
 */
export async function consentInOwnSession(
  baseDir,
  options,
  pageCompleteCheck,
  url
) {
  log.info('Give cookie consent (%s) on %s', options.consent, url);
  // The network idle check needs the engine of the test browser
  const browser = new SeleniumRunner(baseDir, {
    ...options,
    pageCompleteCheckNetworkIdle: false
  });
  try {
    await browser.start();
    await browser.loadAndWait(url, pageCompleteCheck);
    return await giveConsentOnPage(browser, options.consent);
  } finally {
    await browser.stop();
  }
}

/**
 * Load the URL, give cookie consent and clear the cache but keep the
 * cookies, so the measured page has the consent and a cold cache.
 * @returns {Promise<string|undefined>} How the consent was given, an empty
 * string if it was not found, or undefined if the browser cannot do it.
 */
export async function consent(
  browser,
  engineDelegate,
  pageCompleteCheck,
  options,
  url,
  commands
) {
  if (!['chrome', 'edge', 'firefox'].includes(options.browser)) {
    log.error(
      'Cookie consent needs Chrome, Edge or Firefox, because they can clear the cache and keep the cookies'
    );
    return;
  }
  log.info('Give cookie consent (%s) on %s', options.consent, url);
  await browser.loadAndWait(url, pageCompleteCheck, engineDelegate);
  const given = await giveConsentOnPage(browser, options.consent);
  await commands.cache.clearKeepCookies();
  // Leave the page, else the test can think that the navigation to a URL
  // that redirects never happened
  await browser
    .getDriver()
    .get('data:text/html;charset=utf-8,<html><body></body></html>');
  return given;
}
