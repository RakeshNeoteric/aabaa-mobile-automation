/** Device data shared by the Android (adb) and iOS (simctl) setup. */
import path from 'node:path';

/** Device location: Kachiguda, Hyderabad. Kutcom map tests rely on an Indian address. */
export const TEST_LOCATION = { lat: 17.385, lon: 78.4867 };

/** Far from every QA Kutcom (Leh), for the "No nearby Kutcoms found" case. */
export const REMOTE_LOCATION = { lat: 34.1526, lon: 77.5771 };

/** Dummy contacts for the Neighbours / Tuds steps. Numbers are random dummies. */
export const DUMMY_CONTACTS = [
  { name: 'QA Neighbour Anil', phone: '9465508120' },
  { name: 'QA Neighbour Bhavna', phone: '9173251971' },
  { name: 'QA Neighbour Chetan', phone: '9558115904' },
  { name: 'QA Tud Plumber', phone: '9774170296' },
  { name: 'QA Tud Electrician', phone: '9407305526' },
  { name: 'QA Tud Milkman', phone: '9426482304' },
];

/** Image used as the Kutcom avatar (pushed to the gallery). */
export const AVATAR_LOCAL = path.resolve(__dirname, '../../test-assets/kutcom-avatar.jpg');
