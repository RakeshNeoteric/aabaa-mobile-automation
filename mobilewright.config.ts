import { defineConfig, type MobilewrightProjectConfig } from 'mobilewright';
import { env } from './config/env';

/**
 * One project per platform; the same tests run on both.
 *   npx mobilewright test --project=android
 *   npx mobilewright test --project=ios
 *
 * Values come from `.env` (copy `.env.example`), see config/env.ts.
 * A platform is only enabled when its app (or bundle id) is available.
 */
const projects: MobilewrightProjectConfig[] = [];

if (env.android.bundleId) {
  projects.push({
    name: 'android',
    use: {
      platform: 'android',
      deviceType: 'emulator',
      deviceId: env.android.deviceId,
      bundleId: env.android.bundleId,
      installApps: env.android.install ? [env.android.appPath] : undefined,
      installTimeout: 300_000, // large debug APK
      appLaunchTimeout: 60_000,
    },
  });
}

if (env.ios.bundleId) {
  projects.push({
    name: 'ios',
    use: {
      platform: 'ios',
      deviceType: 'simulator',
      deviceId: env.ios.deviceId,
      deviceName: env.ios.deviceName,
      bundleId: env.ios.bundleId,
      installApps: env.ios.install ? [env.ios.appPath] : undefined,
      installTimeout: 300_000,
      appLaunchTimeout: 60_000,
    },
  });
}

if (projects.length === 0) {
  throw new Error(
    'No app configured. Put an APK at apps/app.apk and/or an iOS simulator build at apps/Runner.app, ' +
      'or set APK_PATH / IOS_APP_PATH (or APP_PACKAGE / IOS_BUNDLE_ID) in .env.',
  );
}

export default defineConfig({
  projects,
  autoAppLaunch: true, // restart the app before every test

  testDir: './tests',
  testMatch: '**/*.test.ts',
  outputDir: './test-results',

  timeout: 120_000, // debug Flutter builds are slow to start (~25s cold)
  expect: { timeout: 10_000 },
  retries: env.isCI ? 1 : 0,
  workers: 1, // run serially; one device per platform
  forbidOnly: env.isCI,

  viewTree: 'on-failure', // attach accessibility tree when a test fails
  reporter: [['list'], ['html', { open: 'never' }]],
});
