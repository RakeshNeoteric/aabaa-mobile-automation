import { test, expect, env } from '../../../src/fixtures';
import { loginInLanguage } from '../../../src/flows/l10n';
import { writeSession } from '../../../src/fixtures/session';
import { missingKeys, strings, untranslatedKeys } from '../../../src/l10n';
import { testData } from '../../../test-data';
import { allowedEnglish, nativeTextSample } from '../../../test-data/l10n';
import type { L10nScreen } from '../../../src/flows/l10n';

/**
 * Multilingual cases (test-cases/kut/multilingual.yaml), parameterised by the project's language:
 *   npm run test:l10n                         # all 7 languages
 *   npm run test:l10n -- --project=android-te # one language
 * Expected texts come from the app's .arb files (src/l10n). Same main test account for every language.
 */

/** English UI strings visible on screen that should have been translated (language ≠ en). */
async function englishLeftovers(l10n: L10nScreen): Promise<string[]> {
  if (l10n.lang === 'en') return [];
  const en = strings('en');
  const local = strings(l10n.lang);
  // English values that have a different translation in this language.
  const shouldBeTranslated = new Set(Object.keys(en).filter((k) => local[k] && local[k] !== en[k]).map((k) => en[k]));
  const seen = await l10n.visibleTexts();
  return [...new Set(seen.map((s) => s.text))]
    .filter((txt) => shouldBeTranslated.has(txt) && !allowedEnglish.some((re) => re.test(txt)));
}

/** Texts whose box runs past the screen edges. */
async function overflowing(l10n: L10nScreen): Promise<string[]> {
  const width = await l10n.screenWidth();
  return (await l10n.visibleTexts())
    .filter((s) => s.x < -2 || s.x + s.width > width + 2)
    .map((s) => `${s.text} (x=${s.x}, w=${s.width})`);
}

async function checkScreen(l10n: L10nScreen, name: string) {
  const left = await englishLeftovers(l10n);
  const over = await overflowing(l10n);
  await test.info().attach(`${l10n.lang}-${name}.png`, { body: await l10n.screen.screenshot(), contentType: 'image/png' });
  if (left.length) test.info().annotations.push({ type: 'english-leftover', description: `${name}: ${left.join(' | ')}` });
  if (over.length) test.info().annotations.push({ type: 'overflow', description: `${name}: ${over.join(' | ')}` });
  expect.soft(left, `TC-L.09 untranslated English on ${name}`).toEqual([]);
  expect.soft(over, `TC-L.08 text outside the screen on ${name}`).toEqual([]);
}

/** ☰ menu from the Kutcom home (icon has no label: tapped by position, see SideMenuPage). */
async function openMenu(l10n: L10nScreen, kutcomHeader: import('mobilewright').Locator) {
  const b = await kutcomHeader.boundingBox();
  const width = await l10n.screenWidth();
  for (let i = 0; i < 3; i++) {
    await l10n.screen.tap(Math.round(width * 0.065), Math.round(b.y + b.height / 2));
    if (await l10n.isShown(l10n.key('myKutComs'), 5_000)) return;
  }
  await expect(l10n.key('myKutComs')).toBeVisible();
}

test.describe('Multilingual', () => {
  test('TC-L.12 static translation coverage (.arb files)', async ({ lang }) => {
    test.skip(lang === 'en', 'English is the reference language');
    const missing = missingKeys(lang);
    const same = untranslatedKeys(lang);
    await test.info().attach(`${lang}-missing-keys.json`, {
      body: JSON.stringify({ missing, identicalToEnglish: same }, null, 2), contentType: 'application/json',
    });
    test.info().annotations.push({ type: 'missing-keys', description: `${missing.length} missing, ${same.length} identical to English (D-11)` });
    expect(missing, `${missing.length} keys have no ${lang} translation (shown in English)`).toEqual([]);
  });

  test('TC-L.01 TC-L.05 TC-L.06 first launch in the language: login, OTP and validation texts', async ({
    freshApp, l10n, lang,
  }) => {
    const phone = env.testUser.phone!;
    await test.step('TC-L.01 TC-L.05 TC-L.06 pick language → login → OTP (wrong OTP first) → Home', async () => {
      await loginInLanguage(l10n, phone, env.testUser.otp, { wrongOtp: true, otpSentToast: true });
    });
    writeSession(phone, lang);
    await test.step('TC-L.01 Home tabs in the language', async () => {
      for (const tab of l10n.tabs()) await expect(tab).toBeVisible();
    });
  });

  test('TC-L.03 TC-L.11 TC-L.09 TC-L.08 after restart: Home and Kutcom translated, data unchanged', async ({
    testUser, l10n, kutcomHome,
  }) => {
    await test.step('TC-L.03 language kept after restart (app relaunched, session reused)', async () => {
      await l10n.dismissTutorialIfShown();
      for (const tab of l10n.tabs()) await expect(tab).toBeVisible({ timeout: 30_000 });
    });

    await test.step('TC-L.11 Kutcom data unchanged by the language', async () => {
      await l10n.tabs()[1].tap();
      await expect(l10n.key('homeInviteYourNeighbours')).toBeVisible({ timeout: 30_000 });
      await expect(kutcomHome.header(testData.joinTarget.kutcomName)).toBeVisible();
    });

    await test.step('TC-L.09 TC-L.08 Kutcom home: no English left, nothing off-screen', async () => {
      await checkScreen(l10n, 'kutcom-home');
    });

    await test.step('TC-L.09 TC-L.08 ☰ menu: no English left, nothing off-screen', async () => {
      await openMenu(l10n, kutcomHome.anyHeader);
      await expect(l10n.key('primaryKutCom').first()).toBeVisible();
      await checkScreen(l10n, 'menu');
    });
  });

  test('TC-L.10 TC-L.07 slot rules price and native-script input', async ({ testUser, l10n, kutcomHome }) => {
    await l10n.tabs()[1].tap();
    await expect(l10n.key('homeInviteYourNeighbours')).toBeVisible({ timeout: 30_000 });
    await openMenu(l10n, kutcomHome.anyHeader);
    await l10n.key('joinLabel').first().tap();

    await test.step('TC-L.10 slot rules show ₹250 per annum', async () => {
      await expect(l10n.key('kutcomSlotInfoUnderstandButton')).toBeVisible({ timeout: 30_000 });
      await expect(l10n.screen.getByText(/₹\s?250/).first()).toBeVisible();
      await checkScreen(l10n, 'slot-rules');
      await l10n.key('kutcomSlotInfoUnderstandButton').tap();
    });

    await test.step('TC-L.07 native-script text typed into location search is kept as typed', async () => {
      await expect(l10n.key('selectKutcomLocation')).toBeVisible({ timeout: 30_000 });
      const search = l10n.screen.getByType('TextField').first();
      await search.tap();
      await search.fill(nativeTextSample[l10n.lang]);
      await expect(search).toHaveValue(nativeTextSample[l10n.lang]);
    });

    await test.step('TC-L.05 no-result message in the language', async () => {
      const search = l10n.screen.getByType('TextField').first();
      await search.clear();
      await search.fill(testData.locations.noResultSearch);
      await expect(l10n.key('locationSearchNoResults')).toBeVisible({ timeout: 20_000 });
    });
  });
});
