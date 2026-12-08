/**
 * Platform-neutral device helpers for fixtures and tests. Picks adb (Android) or simctl (iOS)
 * from the project name: android, android-<lang> → Android; ios, ios-<lang> → iOS.
 */

import * as android from './android-device';
import * as ios from './ios-device';
import { REMOTE_LOCATION, TEST_LOCATION } from './device-data';

export { REMOTE_LOCATION, TEST_LOCATION };

export type Platform = 'android' | 'ios';

export const platformOf = (info: { project: { name: string } }): Platform =>
  info.project.name.startsWith('ios') ? 'ios' : 'android';

type AppControl = {
  clearAppData(id: string): Promise<void>;
  terminateApp(id: string): Promise<void>;
};

/** Stop the app, wipe its data, and re-apply permissions + GPS (a wipe resets permissions). */
export async function resetApp(platform: Platform, device: AppControl, appId: string) {
  if (platform === 'ios') return ios.resetApp(device, appId);
  await device.terminateApp(appId).catch(() => {});
  await device.clearAppData(appId);
  android.grantPermissions(appId);
  android.setLocation();
}

/** Move the device GPS fix (defaults to the Hyderabad test location). */
export function setLocation(platform: Platform, loc: { lat: number; lon: number } = TEST_LOCATION) {
  if (platform === 'ios') ios.setLocation(loc);
  else android.setLocation(loc);
}
