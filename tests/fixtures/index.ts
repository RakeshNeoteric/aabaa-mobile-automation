import { test as base, expect } from '@mobilewright/test';
import { LoginPage } from '../pages/login.page';
import { HomePage } from '../pages/home.page';
import { env } from '../../config/env';

type Pages = {
  loginPage: LoginPage;
  homePage: HomePage;
  appPackage: string;
};

/**
 * Custom `test` with page objects as fixtures, so tests can do:
 *   test('...', async ({ loginPage, homePage }) => { ... })
 * Add a fixture here whenever you add a page object.
 */
export const test = base.extend<Pages>({
  /** App id for the platform under test (Android package / iOS bundle id). */
  appPackage: async ({}, use, testInfo) =>
    use((testInfo.project.name === 'ios' ? env.ios.bundleId : env.android.bundleId) ?? ''),
  loginPage: async ({ screen }, use) => use(new LoginPage(screen)),
  homePage: async ({ screen }, use) => use(new HomePage(screen)),
});

export { expect, env };
