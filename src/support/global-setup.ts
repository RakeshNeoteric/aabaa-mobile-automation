import { execFileSync } from 'node:child_process';
import { env } from '../../config/env';
import { prepareDevice } from './android-device';
import { prepareSimulator } from './ios-device';

const run = (cmd: string, args: string[]) => {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return '';
  }
};

const ADB = `${process.env.ANDROID_HOME ?? `${process.env.HOME}/Library/Android/sdk`}/platform-tools/adb`;
const emulatorConnected = () => /^\S+\s+device$/m.test(run(ADB, ['devices']));
const simulatorBooted = () => run('xcrun', ['simctl', 'list', 'devices', 'booted']).includes('(Booted)');

/**
 * Runs once before the whole suite: prepares each platform whose app is configured and whose
 * device is up (permissions, GPS, dummy contacts, gallery image).
 */
export default async function globalSetup() {
  if (env.android.bundleId && emulatorConnected()) prepareDevice();
  if (env.ios.bundleId && simulatorBooted()) prepareSimulator();
}
