import { defineConfig, type MobilewrightProjectConfig } from 'mobilewright';
import { env } from './config/env';
import { LANGUAGES } from './src/l10n';

/**
 * One project per platform; the same tests run on both.
 *   npx mobilewright test --project=android
 *   npx mobilewright test --project=ios
 *
 * Values come from `.env` (copy `.env.example`), see config/env.ts.
 * A platform is only enabled when its app (or bundle id) is available.
 */
const projects: MobilewrightProjectConfig[] = [];

const MULTILINGUAL = '**/kut/multilingual/**';

if (env.android.bundleId) {
  const androidUse = {
    platform: 'android' as const,
    deviceType: 'emulator' as const,
    deviceId: env.android.deviceId,
    bundleId: env.android.bundleId,
    installApps: env.android.install ? [env.android.appPath] : undefined,
    installTimeout: 300_000, // large debug APK
    appLaunchTimeout: 60_000,
  };
  projects.push({ name: 'android', testIgnore: MULTILINGUAL, use: androidUse });

  // Multilingual: the same scripts once per language → android-en, android-hi, …
  // Run a subset with e.g. L10N_LANGS=te,hi
  const langs = process.env.L10N_LANGS?.split(',').map((x) => x.trim()) ?? [...LANGUAGES];
  for (const lang of LANGUAGES.filter((l) => langs.includes(l))) {
    projects.push({ name: `android-${lang}`, testMatch: MULTILINGUAL, use: { ...androidUse, lang } as MobilewrightProjectConfig['use'] });
  }
}

if (env.ios.bundleId) {
  const iosUse = {
    platform: 'ios' as const,
    deviceType: 'simulator' as const,
    deviceId: env.ios.deviceId,
    deviceName: env.ios.deviceName,
    bundleId: env.ios.bundleId,
    // installApps only accepts .zip; the .app is installed by global setup (simctl) instead.
    appLaunchTimeout: 60_000,
  };
  projects.push({ name: 'ios', testIgnore: MULTILINGUAL, use: iosUse });

  // Multilingual on iOS → ios-en, ios-hi, … (same L10N_LANGS filter)
  const langs = process.env.L10N_LANGS?.split(',').map((x) => x.trim()) ?? [...LANGUAGES];
  for (const lang of LANGUAGES.filter((l) => langs.includes(l))) {
    projects.push({ name: `ios-${lang}`, testMatch: MULTILINGUAL, use: { ...iosUse, lang } as MobilewrightProjectConfig['use'] });
  }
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
  globalSetup: './src/support/global-setup.ts', // permissions, location, dummy contacts, gallery image (adb / simctl)
  testMatch: '**/*.test.ts',
  outputDir: './test-results',

  timeout: 300_000, // cold start ~25s + map/location screens; a one-time login adds ~90s // debug Flutter builds are slow to start (~25s cold)
  expect: { timeout: 10_000 },
  retries: env.isCI ? 1 : 0,
  workers: 1, // run serially; one device per platform
  forbidOnly: env.isCI,

  viewTree: 'on-failure', // attach accessibility tree when a test fails
  reporter: [['list'], ['html', { open: 'never' }], ['json', { outputFile: 'reports/results.json' }]],
});
