import { test, expect } from '../../../src/fixtures';
import { LanguagePage } from '../../../src/pages/kut/language.page';

/** US-1.1 Choose the app language (first launch). */
test.describe('US-1.1 choose language', () => {
  test('TC-1.1.01 first launch shows all 7 languages and Apply', async ({ freshApp, languagePage }) => {
    await languagePage.expectLoaded();
    for (const name of LanguagePage.LANGUAGES) {
      await expect(languagePage.language(name)).toBeVisible();
    }
    await expect(languagePage.applyButton).toBeVisible();
  });

  test('TC-1.1.02 English → Apply Language opens mobile login', async ({ freshApp, languagePage, loginPage }) => {
    await languagePage.expectLoaded();
    await languagePage.choose('English');
    await loginPage.expectLoaded();
    await expect(loginPage.getOtpButton).toBeVisible();
    await expect(loginPage.signOutWarning).toBeVisible();
  });

  test('TC-1.1.03 language choice is remembered after an app restart', async ({
    freshApp, device, appPackage, languagePage, loginPage,
  }) => {
    await languagePage.expectLoaded();
    await languagePage.choose('English');
    await loginPage.expectLoaded();

    await device.terminateApp(appPackage);
    await device.launchApp(appPackage);
    await loginPage.expectLoaded();
    await expect(languagePage.header).toBeHidden();
  });
});
