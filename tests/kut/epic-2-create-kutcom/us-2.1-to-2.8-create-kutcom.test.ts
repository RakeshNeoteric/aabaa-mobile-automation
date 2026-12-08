import { test, expect } from '../../../src/fixtures';
import { platformOf } from '../../../src/support/device';

/**
 * Epic 2 — create a new Kutcom, end to end, with the negative checks of each step inline.
 * Uses a NEW user (newUser fixture): creating a Kutcom uses a free slot, so the main account's slots stay untouched.
 * Neighbours / Tuds come from dummy contacts seeded by src/support/global-setup.ts.
 * Also covers US-1.6 (first-time tutorial), which pops up the first time the Tuds tab is used.
 */
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

test.describe('Epic 2 create Kutcom', () => {
  test.setTimeout(15 * 60_000);

  test('TC-1.6.01 TC-2.1.01 TC-2.2.01 TC-2.3.01 TC-2.4.01 TC-2.4.02 TC-2.5.01 TC-2.5.02 TC-2.6.01 TC-2.6.02 TC-2.7.01 TC-2.8.01 TC-2.8.02 new user creates a gated Kutcom with house, 2 neighbours and 2 Tuds', async ({
    newUser: user, device, appPackage, homePage,
    tudsTab, slotRules, kutcomLocation, nearbyKutcoms, kutcomDetails, houseDetails,
    inviteNeighbours, addTuds, kutcomWelcome, kutcomHome,
  }, testInfo) => {
    const kutcomName = `QA ${pick(['Lotus', 'Jasmine', 'Banyan', 'Lake', 'Sunrise', 'Palm'])} Residency`;

    testInfo.annotations.push({ type: 'user', description: `${user.name} / ${user.mobile} / ${user.aabaaNumber}` });
    testInfo.annotations.push({ type: 'kutcom', description: kutcomName });

    await test.step('right after signup: Tuds tab shows the no-Kutcom state, no tutorial yet (D-13)', async () => {
      await homePage.tabs.tuds.tap();
      await tudsTab.expectNoKutcomState();
      await expect(tudsTab.tutorialTitle).toBeHidden();
    });

    // The tutorial status is fetched on the splash screen (and on OTP login), not after signup,
    // so it first shows on the next launch: Home opens on the Tuds tab with the carousel.
    await test.step('TC-1.6.01 relaunch → "Know Your Aabaa" 3 cards → "You\'re all set!" → Got it!', async () => {
      await device.terminateApp(appPackage);
      await device.launchApp(appPackage);
      await expect(tudsTab.tutorialTitle).toBeVisible({ timeout: 90_000 });
      const cards = await tudsTab.completeTutorialIfShown();
      expect(cards, 'the tutorial has 3 term cards').toBe(3);
      await tudsTab.expectNoKutcomState();
      await tudsTab.openCreateJoinKutcom();
    });

    await test.step('TC-2.1.01 slot rules → I Understand', async () => {
      await slotRules.expectLoaded();
      await expect(slotRules.freeSlots).toBeVisible();
      await expect(slotRules.paidSlots).toBeVisible();
      await expect(slotRules.paidPrice).toBeVisible();
      await slotRules.iUnderstand.tap();
    });

    await test.step('TC-2.2.01 location map shows the Hyderabad GPS address → Confirm', async () => {
      await kutcomLocation.expectLoaded();
      await expect(kutcomLocation.search).toBeVisible();
      await kutcomLocation.confirm.tap();
    });

    await test.step('TC-2.3.01 nearby list → Create a New Kutcom → advisory OK', async () => {
      await nearbyKutcoms.expectLoaded();
      await expect(nearbyKutcoms.nearbyTitle.or(nearbyKutcoms.noneFound)).toBeVisible();
      await nearbyKutcoms.startNewKutcom();
    });

    await test.step('TC-2.4.01 negative: empty details → avatar + type errors, stays on step', async () => {
      await kutcomDetails.expectLoaded();
      await kutcomDetails.next.tap();
      await expect(kutcomDetails.avatarError).toBeVisible();
      await expect(kutcomDetails.typeError).toBeVisible();
      await expect(houseDetails.header).toBeHidden();
    });

    await test.step('TC-2.4.02 details: avatar, name, Gated, gate location, address → Next', async () => {
      await kutcomDetails.uploadAvatarFromGallery(platformOf(test.info()));
      await kutcomDetails.nameInput.fill(kutcomName);
      await kutcomDetails.gated.tap();
      await expect(kutcomDetails.gateLocationLabel).toBeVisible();

      await kutcomDetails.mapField.tap();
      await kutcomLocation.expectLoaded();
      await kutcomLocation.confirm.tap();
      await kutcomDetails.expectLoaded();

      await kutcomDetails.gatedAddressInput.fill(`Plot 12, ${kutcomName}, Kachiguda, Hyderabad`);
      await kutcomDetails.next.tap();
    });

    await test.step('TC-2.5.01 negative: empty house number stays on step', async () => {
      await houseDetails.expectLoaded();
      await houseDetails.next.tap();
      await expect(inviteNeighbours.hint).toBeHidden({ timeout: 4_000 });
      await expect(houseDetails.header).toBeVisible();
    });

    await test.step('TC-2.5.02 house number 12A → Next', async () => {
      await houseDetails.houseNumber.fill('12A');
      await houseDetails.next.tap();
    });

    await test.step('TC-2.6.01 negative: 0 and 1 neighbours → "Please add at least two neighbours."', async () => {
      await inviteNeighbours.expectLoaded();
      await expect(inviteNeighbours.contact('QA Neighbour Anil')).toBeVisible();

      await inviteNeighbours.inviteButton.tap();
      await expect(inviteNeighbours.atLeastTwoError).toBeVisible();
      await inviteNeighbours.waitForToastToClear();

      await inviteNeighbours.select('QA Neighbour Anil');
      await inviteNeighbours.inviteButton.tap();
      await expect(inviteNeighbours.atLeastTwoError).toBeVisible();
      await inviteNeighbours.waitForToastToClear();
    });

    await test.step('TC-2.6.02 2 neighbours → Invite Neighbours', async () => {
      await inviteNeighbours.select('QA Neighbour Bhavna');
      await inviteNeighbours.inviteButton.tap();
    });

    await test.step('TC-2.7.01 add 2 Tuds → Confirm', async () => {
      await addTuds.expectLoaded();
      await addTuds.select('QA Tud Plumber', 'QA Tud Electrician');
      await addTuds.confirm.tap();
    });

    await test.step('TC-2.8.01 welcome lists the invitees and Tuds → Continue', async () => {
      await kutcomWelcome.expectLoaded(kutcomName);
      await expect(kutcomWelcome.invitationSentTo).toBeVisible();
      await expect(kutcomWelcome.text('QA Neighbour Anil, QA Neighbour Bhavna')).toBeVisible();
      await expect(kutcomWelcome.tudsAdded).toBeVisible();
      await expect(kutcomWelcome.text('QA Tud Plumber, QA Tud Electrician')).toBeVisible();
      await kutcomWelcome.continue.tap();
    });

    await test.step('TC-2.8.02 lands on the new Kutcom in the Tuds tab', async () => {
      await kutcomHome.expectLoaded(kutcomName);
    });
  });
});
