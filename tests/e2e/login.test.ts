import { test, expect, env } from '../fixtures';

/**
 * Example flow. Skipped until you set TEST_USER_EMAIL / TEST_USER_PASSWORD in .env
 * AND update the locators in tests/pages/*.page.ts to match your app.
 */
test.describe('login', () => {
  test.skip(!env.testUser.email, 'Set TEST_USER_EMAIL and TEST_USER_PASSWORD in .env');

  test('valid user can sign in', async ({ loginPage, homePage }) => {
    await loginPage.expectLoaded();
    await loginPage.login(env.testUser.email, env.testUser.password);
    await homePage.expectLoaded();
  });

  test('wrong password shows an error', async ({ loginPage }) => {
    await loginPage.expectLoaded();
    await loginPage.login(env.testUser.email, 'wrong-password');
    await expect(loginPage.errorMessage).toBeVisible();
  });
});
