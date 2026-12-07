import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..');

// Load .env (Node >= 20.12 has this built in, no dotenv needed).
const envFile = path.join(ROOT, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

/** Find the newest `aapt` in the Android SDK build-tools. */
function findAapt(): string | undefined {
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT;
  if (!sdk) return undefined;
  const dir = path.join(sdk, 'build-tools');
  if (!existsSync(dir)) return undefined;
  for (const v of readdirSync(dir).sort().reverse()) {
    const aapt = path.join(dir, v, 'aapt');
    if (existsSync(aapt)) return aapt;
  }
  return undefined;
}

/** Read the applicationId out of an APK. */
function packageFromApk(apk: string): string | undefined {
  const aapt = findAapt();
  if (!aapt || !existsSync(apk)) return undefined;
  try {
    const out = execFileSync(aapt, ['dump', 'badging', apk], { encoding: 'utf8' });
    return /package: name='([^']+)'/.exec(out)?.[1];
  } catch {
    return undefined;
  }
}

/** Read CFBundleIdentifier out of an iOS .app bundle. */
function bundleIdFromApp(app: string): string | undefined {
  const plist = path.join(app, 'Info.plist');
  if (!existsSync(plist)) return undefined;
  try {
    return execFileSync('/usr/libexec/PlistBuddy', ['-c', 'Print :CFBundleIdentifier', plist], {
      encoding: 'utf8',
    }).trim();
  } catch {
    return undefined;
  }
}

const shouldInstall = (file: string) => process.env.INSTALL_APP !== 'false' && process.env.INSTALL_APK !== 'false' && existsSync(file);

const apkPath = path.resolve(ROOT, process.env.APK_PATH ?? 'apps/app.apk');
const iosAppPath = path.resolve(ROOT, process.env.IOS_APP_PATH ?? 'apps/Runner.app');

export const android = {
  appPath: apkPath,
  bundleId: process.env.APP_PACKAGE || packageFromApk(apkPath),
  install: shouldInstall(apkPath),
  deviceId: process.env.ANDROID_DEVICE_ID || process.env.DEVICE_ID || undefined,
};

export const ios = {
  appPath: iosAppPath,
  bundleId: process.env.IOS_BUNDLE_ID || bundleIdFromApp(iosAppPath),
  install: shouldInstall(iosAppPath),
  deviceId: process.env.IOS_DEVICE_ID || undefined,
  deviceName: new RegExp(process.env.IOS_DEVICE_NAME || 'iPhone'),
};

export const env = {
  android,
  ios,
  isCI: !!process.env.CI,
  testUser: {
    email: process.env.TEST_USER_EMAIL ?? '',
    password: process.env.TEST_USER_PASSWORD ?? '',
  },
};
