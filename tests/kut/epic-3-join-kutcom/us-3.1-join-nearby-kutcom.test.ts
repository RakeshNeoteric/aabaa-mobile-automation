import { test, expect } from '../../../src/fixtures';
import { goToKutcomHome, openJoinFromMenu, openNearbyList } from '../../../src/flows/kutcom';
import { REMOTE_LOCATION, platformOf, setLocation } from '../../../src/support/device';
import { testData } from '../../../test-data';

/**
 * US-3.1 Join a nearby Kutcom. Cases: test-cases/epic-3-join-kutcom.md
 *
 * Read-only checks run as the main test account (session reused, no re-login). It already owns
 * a Kutcom, so Create/Join is opened from the ☰ menu's free slot.
 * The real join (TC-3.1.03/04/05/08) uses a NEW user, so the main account's free slots stay
 * untouched, and it joins the main account's own QA Kutcom, so nobody else's data changes.
 */
test.describe('US-3.1 join a nearby Kutcom', () => {
  test.describe('as the main test account (no join)', () => {
    let ownKutcom = '';

    test.beforeEach(async ({ testUser, homePage, kutcomHome, sideMenu, slotRules }) => {
      ownKutcom = await goToKutcomHome({ homePage, kutcomHome });
      await openJoinFromMenu({ kutcomHome, sideMenu, slotRules });
    });

    test('TC-3.1.01 TC-3.1.02 TC-3.1.06 nearby list → preview → Back does not join', async ({
      slotRules, kutcomLocation, nearbyKutcoms, kutcomPreview,
    }) => {
      await openNearbyList({ slotRules, kutcomLocation, nearbyKutcoms });

      await test.step('TC-3.1.01 list shows nearby Kutcoms with "Join Kutcom"', async () => {
        await expect(nearbyKutcoms.nearbyTitle).toBeVisible();
        await expect(nearbyKutcoms.text('(Neighbourhood Communities)')).toBeVisible();
        await expect(nearbyKutcoms.joinButtons.first()).toBeVisible({ timeout: 30_000 });
      });

      await test.step('TC-3.1.02 "Join Kutcom" opens the preview with Back / Join', async () => {
        await nearbyKutcoms.joinButtons.first().tap();
        await kutcomPreview.expectLoaded();
        await expect(kutcomPreview.type).toBeVisible();
        await expect(kutcomPreview.address).toBeVisible();
        const name = await kutcomPreview.kutcomName();
        test.info().annotations.push({ type: 'preview', description: name });
        expect(name, 'the user must not be offered their own Kutcom').not.toBe(ownKutcom);
      });

      await test.step('TC-3.1.06 Back returns to the list without joining', async () => {
        await kutcomPreview.back.tap();
        await nearbyKutcoms.expectLoaded();
        await expect(kutcomPreview.join).toBeHidden();
      });
    });

    test('TC-3.1.07 TC-3.1.10 TC-3.1.11 TC-3.1.09 House Details validation and Back (no join)', async ({
      slotRules, kutcomLocation, nearbyKutcoms, kutcomPreview, joinHouse,
    }) => {
      await openNearbyList({ slotRules, kutcomLocation, nearbyKutcoms });
      await nearbyKutcoms.joinButtons.first().tap();
      await kutcomPreview.expectLoaded();
      await kutcomPreview.join.tap();
      await joinHouse.expectLoaded();

      await test.step('TC-3.1.07 empty house number → Confirm blocked', async () => {
        await joinHouse.expectConfirmBlocked();
      });

      await test.step('TC-3.1.10 spaces only → Confirm blocked', async () => {
        await joinHouse.houseNumber.fill('   ');
        await joinHouse.expectConfirmBlocked();
      });

      await test.step('TC-3.1.11 "@" and "!" are filtered, "/ - #" kept', async () => {
        await joinHouse.houseNumber.clear();
        await joinHouse.houseNumber.fill(testData.houseNumbers.withSymbols.typed);
        await expect(joinHouse.houseNumber).toHaveValue(testData.houseNumbers.withSymbols.kept);
      });

      await test.step('TC-3.1.11 no length cap today: 40 characters accepted (defect D-08)', async () => {
        await joinHouse.houseNumber.clear();
        await joinHouse.houseNumber.fill(testData.houseNumbers.long40);
        await expect(joinHouse.houseNumber).toHaveValue(testData.houseNumbers.long40);
        await joinHouse.houseNumber.clear();
      });

      await test.step('TC-3.1.09 Back from House Details leaves without joining', async () => {
        await joinHouse.goBack(); // first Back may only close the keyboard
        if (await joinHouse.isShown(joinHouse.header, 1_500)) await joinHouse.goBack();
        await nearbyKutcoms.expectLoaded();
      });
    });

    test('TC-3.1.14 location search with no result', async ({ slotRules, kutcomLocation }) => {
      await slotRules.iUnderstand.tap();
      await kutcomLocation.expectLoaded();
      await kutcomLocation.search.tap();
      await kutcomLocation.search.fill(testData.locations.noResultSearch);
      await expect(kutcomLocation.text('No places found. Try a different search.')).toBeVisible({ timeout: 20_000 });
    });

    test('TC-3.1.13 no Kutcoms in range → "No nearby Kutcoms found"', async ({
      slotRules, kutcomLocation, nearbyKutcoms,
    }) => {
      try {
        setLocation(platformOf(test.info()), REMOTE_LOCATION);
        await slotRules.iUnderstand.tap();
        await expect(kutcomLocation.header).toBeVisible({ timeout: 30_000 });
        await expect(kutcomLocation.text(/Leh/).first()).toBeVisible({ timeout: 30_000 });
        await kutcomLocation.confirm.tap();
        await nearbyKutcoms.expectLoaded();
        await expect(nearbyKutcoms.noneFound).toBeVisible({ timeout: 30_000 });
        await expect(nearbyKutcoms.joinButtons).toHaveCount(0);
      } finally {
        setLocation(platformOf(test.info()));
      }
    });
  });

  test.describe('as a new user (real join)', () => {
    test.setTimeout(12 * 60_000);

    test('TC-3.1.08 TC-3.1.03 TC-3.1.04 duplicate house blocked, then join with a new house; persists after restart', async ({
      newUser, device, appPackage, homePage, tudsTab, slotRules, kutcomLocation, nearbyKutcoms,
      kutcomPreview, joinHouse, joinWelcome, kutcomHome,
    }) => {
      const target = testData.joinTarget.kutcomName;
      const house = testData.houseNumbers.unique();
      test.info().annotations.push({ type: 'joiner', description: `${newUser.name} / ${newUser.mobile}` });
      test.info().annotations.push({ type: 'joined', description: `${target} / house ${house}` });

      await test.step('Tuds tab → Create/Join → nearby list', async () => {
        await homePage.tabs.tuds.tap();
        await tudsTab.expectNoKutcomState();
        await tudsTab.openCreateJoinKutcom();
        await openNearbyList({ slotRules, kutcomLocation, nearbyKutcoms });
      });

      await test.step(`find "${target}" in the list (names are only readable on the preview)`, async () => {
        const found = await nearbyKutcoms.openPreviewNamed(target, kutcomPreview);
        expect(found, `"${target}" should be listed near the test location`).toBe(true);
        await kutcomPreview.join.tap();
        await joinHouse.expectLoaded();
      });

      await test.step(`TC-3.1.08 existing house "${testData.joinTarget.existingHouse}" → blocked`, async () => {
        await joinHouse.houseNumber.fill(testData.joinTarget.existingHouse);
        await joinHouse.confirm.tap();
        await expect(joinWelcome.anyJoinedMessage).toBeHidden({ timeout: 10_000 });
        await joinHouse.dismissErrorIfShown();
        await expect(joinHouse.header).toBeVisible();
      });

      await test.step(`TC-3.1.03 new house "${house}" → Confirm → welcome → Continue`, async () => {
        await joinHouse.houseNumber.clear();
        await joinHouse.houseNumber.fill(house);
        await joinHouse.confirm.tap();
        await expect(joinWelcome.successfullyJoined(target)).toBeVisible({ timeout: 60_000 });
        await joinWelcome.continueToKutcom.tap();
        await expect(kutcomHome.header(target)).toBeVisible({ timeout: 30_000 });
      });

      await test.step('TC-3.1.04 still in the Kutcom after a restart', async () => {
        await device.terminateApp(appPackage);
        await device.launchApp(appPackage);
        await homePage.expectLoaded();
        await homePage.tabs.tuds.tap();
        await expect(kutcomHome.header(target)).toBeVisible({ timeout: 30_000 });
      });
    });
  });
});
