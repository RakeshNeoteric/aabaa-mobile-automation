import { expect } from '@mobilewright/test';
import type { HomePage } from '../pages/kut/home.page';
import type {
  KutcomHomePage, KutcomLocationPage, KutcomSlotRulesPage, NearbyKutcomsPage, SideMenuPage,
} from '../pages/kut/kutcom.pages';

/** Home → Tuds tab → the user's Kutcom home. Returns the Kutcom name in the header. */
export async function goToKutcomHome(p: { homePage: HomePage; kutcomHome: KutcomHomePage }): Promise<string> {
  await p.homePage.tabs.tuds.tap();
  await expect(p.kutcomHome.inviteNeighbours).toBeVisible({ timeout: 30_000 });
  return p.kutcomHome.currentKutcomName();
}

/** Kutcom home → ☰ → first free slot "Join" → slot rules screen. */
export async function openJoinFromMenu(p: {
  kutcomHome: KutcomHomePage; sideMenu: SideMenuPage; slotRules: KutcomSlotRulesPage;
}) {
  await p.sideMenu.open(p.kutcomHome.anyHeader);
  await expect(p.sideMenu.freeSlotJoins.first()).toBeVisible();
  await p.sideMenu.firstFreeSlotJoin.tap();
  await p.slotRules.expectLoaded();
}

/** Slot rules → I Understand → location (GPS) → Confirm → nearby list. */
export async function openNearbyList(p: {
  slotRules: KutcomSlotRulesPage; kutcomLocation: KutcomLocationPage; nearbyKutcoms: NearbyKutcomsPage;
}) {
  await p.slotRules.iUnderstand.tap();
  await p.kutcomLocation.expectLoaded();
  await p.kutcomLocation.confirm.tap();
  await p.nearbyKutcoms.expectLoaded();
}
