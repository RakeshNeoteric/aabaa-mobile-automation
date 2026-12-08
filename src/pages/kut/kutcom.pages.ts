import { expect } from '@mobilewright/test';
import type { Locator } from 'mobilewright';
import { BasePage } from './base.page';

/** US-2.1 "Before You Create/Join A Kutcom" — slot rules. */
export class KutcomSlotRulesPage extends BasePage {
  readonly header = this.text('Before You Create/Join A Kutcom');
  readonly freeSlots = this.text('3 Free Kutcom Slots');
  readonly paidSlots = this.text('Paid Kutcom Slots');
  readonly paidPrice = this.text(/₹250 per annum/);
  readonly iUnderstand = this.text('I Understand');

  async expectLoaded() {
    await expect(this.header).toBeVisible({ timeout: 30_000 });
  }
}

/** US-2.2 "Select Kutcom Location" map. Also used for the gated main-gate location. */
export class KutcomLocationPage extends BasePage {
  readonly header = this.text('Select Kutcom Location');
  readonly search = this.screen.getByLabel('Search for a Location');
  readonly hyderabadAddress = this.text(/Hyderabad, Telangana/);
  readonly confirm = this.text('Confirm');

  async expectLoaded() {
    await expect(this.header).toBeVisible({ timeout: 30_000 });
    // The address under the pin comes from reverse-geocoding the emulator GPS fix.
    await expect(this.hyderabadAddress).toBeVisible({ timeout: 30_000 });
  }
}

/** US-2.3 "Join near by Kutcom or Create a new Kutcom". */
export class NearbyKutcomsPage extends BasePage {
  readonly header = this.text('Join near by Kutcom\nor\nCreate a new Kutcom');
  readonly nearbyTitle = this.text('Nearby Kutcoms');
  readonly noneFound = this.text('No nearby Kutcoms found');
  readonly createNew = this.text('Create a New Kutcom');
  readonly joinButtons = this.text('Join Kutcom');

  // "Kutcom Advisory" dialog after "Create a New Kutcom"
  readonly advisoryTitle = this.text('Kutcom Advisory');
  readonly advisoryOk = this.text('OK');

  async expectLoaded() {
    await expect(this.createNew).toBeVisible({ timeout: 30_000 });
  }

  /**
   * Card names aren't in the accessibility tree (defect D-03), so open each card's preview,
   * read the name there, and go Back if it isn't the one. Leaves the matching preview open.
   */
  async openPreviewNamed(name: string, preview: KutcomPreviewPage, maxCards = 6): Promise<boolean> {
    await expect(this.joinButtons.first()).toBeVisible({ timeout: 30_000 });
    const count = Math.min(await this.joinButtons.count(), maxCards);
    for (let i = 0; i < count; i++) {
      await this.joinButtons.nth(i).tap();
      await preview.expectLoaded();
      if ((await preview.kutcomName()) === name) return true;
      await preview.back.tap();
      await this.expectLoaded();
    }
    return false;
  }

  async startNewKutcom() {
    await this.createNew.tap();
    await expect(this.advisoryTitle).toBeVisible({ timeout: 15_000 });
    // A text tap on "OK" does not reach the button (the dialog also has an image labelled "OK"),
    // so tap the centre of the OK text by coordinates.
    await this.tapCenter(this.advisoryOk);
    await expect(this.advisoryTitle).toBeHidden({ timeout: 10_000 });
  }
}

/** US-2.4 Step 1 "Add Kutcom Details". */
export class KutcomDetailsPage extends BasePage {
  readonly header = this.text('Add Kutcom Details');
  readonly avatar = this.text('Kutcom Avatar *');
  readonly avatarError = this.text('Please upload a Kutcom picture to continue.');
  readonly nameInput = this.screen.getByLabel('Enter Kutcom Name');
  readonly typeError = this.text('Please select type of Kutcom');
  readonly street = this.text('Street');
  readonly gated = this.text('Gated');
  readonly gateLocationLabel = this.text('Select the main gate location of your Gated Community on the map *');
  readonly mapField = this.screen.getByLabel('Map');
  readonly gatedAddressInput = this.screen.getByLabel('Enter Address');
  readonly next = this.text('Next');

  // Image source sheet + Android photo picker
  readonly gallery = this.screen.getByLabel('Gallery', { exact: true });
  readonly pickerPhoto = this.screen.getByLabel('Photo taken on', { exact: false });
  readonly pickerDone = this.text('Done');

  async expectLoaded() {
    await expect(this.header).toBeVisible({ timeout: 30_000 });
  }

  // iOS photo picker (PHPicker): thumbnails are labelled "Photo, <date>"; one tap picks and closes.
  // Not yet checked on a device (no iOS build yet).
  readonly iosPickerPhoto = this.screen.getByLabel('Photo', { exact: false });

  /** Pick the test image added to the device gallery by global setup. */
  async uploadAvatarFromGallery(platform: 'android' | 'ios' = 'android') {
    await this.tapCenter(this.avatar);
    await this.gallery.tap();
    if (platform === 'ios') {
      await this.iosPickerPhoto.first().tap();
    } else {
      await this.pickerPhoto.nth(0).tap();
      await this.pickerDone.tap();
    }
    await expect(this.header).toBeVisible({ timeout: 20_000 });
    await expect(this.avatarError).toBeHidden();
  }
}

/** US-2.5 Step 2 "Add House Details". */
export class HouseDetailsPage extends BasePage {
  readonly header = this.text('Add House Details');
  readonly houseNumber = this.screen.getByLabel('Enter House Number');
  readonly landmark = this.screen.getByLabel('Enter landmark');
  readonly addressPreview = this.text('Your House Address');
  readonly next = this.text('Next');

  async expectLoaded() {
    await expect(this.header).toBeVisible({ timeout: 30_000 });
  }
}

/** US-2.6 Step 3 "Invite Neighbours" (needs READ_CONTACTS + dummy contacts). */
export class InviteNeighboursPage extends BasePage {
  readonly header = this.screen.getByText('Invite Neighbours', { exact: true }).nth(0);
  readonly hint = this.text('Invite at least two neighbours');
  readonly search = this.screen.getByLabel('Search');
  readonly inviteButton = this.screen.getByText('Invite Neighbours', { exact: true }).last();
  readonly atLeastTwoError = this.text('Please add at least two neighbours.');

  contact(name: string) {
    return this.text(name);
  }

  async expectLoaded() {
    await expect(this.hint).toBeVisible({ timeout: 30_000 });
  }

  /** Rows toggle only via the circle on the right; tapping the name does nothing. */
  async select(...names: string[]) {
    for (const n of names) await this.tapRowEnd(this.contact(n));
  }

  async waitForToastToClear() {
    await expect(this.atLeastTwoError).toBeHidden({ timeout: 10_000 });
  }
}

/** US-2.7 Step 4 "Add Tuds (Optional) — Service Providers". */
export class AddTudsPage extends BasePage {
  readonly header = this.text('Add Tuds (Optional)');
  readonly confirm = this.text('Confirm');

  contact(name: string) {
    return this.screen.getByText(name, { exact: true }).last();
  }

  async expectLoaded() {
    await expect(this.header).toBeVisible({ timeout: 30_000 });
  }

  async select(...names: string[]) {
    for (const n of names) await this.tapRowEnd(this.contact(n));
  }
}

/** US-2.8 Welcome screen after creating the Kutcom. */
export class KutcomWelcomePage extends BasePage {
  readonly welcomeTo = this.text('Welcome to');
  readonly invitationSentTo = this.text('Invitation has been sent to:');
  readonly tudsAdded = this.text('Tuds added to MyTudBook :');
  readonly continue = this.text('Continue');

  kutcomName(name: string) {
    return this.text(`${name} Kutcom`);
  }

  async expectLoaded(name: string) {
    await expect(this.welcomeTo).toBeVisible({ timeout: 30_000 });
    await expect(this.kutcomName(name)).toBeVisible();
  }
}

/** Tuds tab after the user has a Kutcom. */
export class KutcomHomePage extends BasePage {
  readonly inviteNeighbours = this.text('Invite your neighbours');
  readonly inviteTuds = this.text('Invite your Tuds');
  readonly addATud = this.text('Add a Tud');
  readonly helpCoachmark = this.text('Tap the Heading to view Help text.');

  header(name: string) {
    return this.screen.getByText(name, { exact: true }).first();
  }

  /** The Kutcom name in the app bar, whatever it is. */
  readonly anyHeader = this.screen.getByType('Header').first();

  async currentKutcomName(): Promise<string> {
    await expect(this.anyHeader).toBeVisible({ timeout: 30_000 });
    return ((await this.anyHeader.getText()) ?? '').trim();
  }

  async expectLoaded(name: string) {
    await expect(this.header(name)).toBeVisible({ timeout: 30_000 });
    await expect(this.inviteNeighbours).toBeVisible();
    await expect(this.inviteTuds).toBeVisible();
  }
}

/**
 * Hamburger (side) menu opened from the Kutcom home header.
 * The menu icon has no accessibility node, so it is tapped by position (left of the header title).
 */
export class SideMenuPage extends BasePage {
  readonly viewProfile = this.text('View Profile');
  readonly myKutcoms = this.text('My Kutcoms');
  readonly primaryKutcom = this.text('Primary Kutcom');
  /** "Join" on the first empty free slot. */
  readonly firstFreeSlotJoin = this.text('Join').first();
  readonly freeSlotJoins = this.text('Join');

  slot(label: RegExp | string) {
    return this.text(label);
  }

  /** Open the menu from the Kutcom home. `headerTitle` is the Kutcom name shown in the header. */
  async open(headerTitle: Locator) {
    const b = await headerTitle.boundingBox();
    // The ☰ icon sits at the far left of the header row (x ≈ 6.5% of the screen width).
    const width = await this.screenWidth();
    for (let attempt = 0; attempt < 3; attempt++) {
      await this.screen.tap(Math.round(width * 0.065), Math.round(b.y + b.height / 2));
      if (await this.isShown(this.myKutcoms, 5_000)) return;
      // The first tap can be eaten by the "Tap the Heading…" coach mark.
    }
    await expect(this.myKutcoms).toBeVisible();
  }
}

/** Kutcom profile preview opened from a nearby card (US-3.1): Back / Join at the bottom. */
export class KutcomPreviewPage extends BasePage {
  readonly createdOn = this.text('Created on');
  readonly type = this.text('Type');
  readonly address = this.text('Address');
  readonly back = this.text('Back');
  readonly join = this.text('Join');

  async expectLoaded() {
    await expect(this.join).toBeVisible({ timeout: 30_000 });
    await expect(this.back).toBeVisible();
    await expect(this.createdOn).toBeVisible();
  }

  /** The Kutcom name: the only text that isn't a fixed label (shown in the header). */
  async kutcomName(): Promise<string> {
    const fixed = new Set(['House', 'Created on', 'Type', 'Address', 'Map Location', 'Back', 'Join', 'Street', 'Gated']);
    const texts: string[] = [];
    const walk = (n: { text?: string; children?: unknown[] }) => {
      if (n.text) texts.push(n.text.trim());
      (n.children as typeof n[] | undefined)?.forEach(walk);
    };
    (await this.screen.viewTree()).forEach(walk);
    const candidates = texts.filter((t) => t.length > 1 && !fixed.has(t) && !/^[:\d\s]+$/.test(t) && !/^\d/.test(t) && !t.includes(','));
    return candidates[candidates.length - 1] ?? '';
  }
}

/** House Details in join mode (US-3.1 step 4 / US-3.2): house number → Confirm. */
export class JoinHouseDetailsPage extends BasePage {
  readonly header = this.text('House Details');
  readonly houseNumberLabel = this.text('House Number *');
  readonly houseNumber = this.screen.getByType('TextField').first();
  readonly landmarkLabel = this.text('Land Mark (Optional)');
  readonly addressPreview = this.text('Your House Address');
  readonly addMembers = this.text('Add House Members (Optional)');
  readonly confirm = this.text('Confirm');
  // Drawn on screen but not in the accessibility tree today (see findings); kept for when it is.
  readonly houseNumberRequired = this.text('House number is required');

  async expectLoaded() {
    await expect(this.header).toBeVisible({ timeout: 30_000 });
    await expect(this.houseNumberLabel).toBeVisible();
  }

  readonly errorOk = this.text('OK');

  /** Close the backend error dialog (e.g. duplicate house) if one is open. */
  async dismissErrorIfShown() {
    if (await this.isShown(this.errorOk, 5_000)) await this.tapCenter(this.errorOk);
    await expect(this.errorOk).toBeHidden({ timeout: 10_000 });
  }

  /** Confirm must not leave this screen (validation failed). */
  async expectConfirmBlocked() {
    await this.confirm.tap();
    await this.pause(3_000); // give a wrongly accepted Confirm time to navigate away
    await expect(this.header).toBeVisible();
    await expect(this.houseNumberLabel).toBeVisible();
  }
}

/** Welcome dialog on the Kutcom home right after joining (US-3.1 step 5). */
export class JoinWelcomePage extends BasePage {
  successfullyJoined(kutcomName: string) {
    return this.text(`You have successfully joined ${kutcomName}`);
  }
  readonly anyJoinedMessage = this.text(/^You have successfully joined /);
  readonly continueToKutcom = this.text('Continue to Kutcom');
}
