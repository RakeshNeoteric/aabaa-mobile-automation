import { expect } from '@mobilewright/test';
import { BasePage } from './base.page';

/** Tuds bottom tab for a user with no Kutcom, plus the first-time "Know Your Aabaa" tutorial. */
export class TudsTabPage extends BasePage {
  readonly welcome = this.text('Welcome To Tudchat');
  readonly createJoinKutcom = this.text('Create/Join Kutcom');

  // Tutorial (shown on the first visits; backend max-show-count = 3)
  readonly tutorialTitle = this.text('Know Your Aabaa');
  readonly tutorialStep = this.text(/^\d of 3$/);
  readonly tutorialNext = this.text('Next');
  readonly tutorialDone = this.text("You're all set!");
  readonly gotIt = this.text('Got it!');

  async expectNoKutcomState() {
    await expect(this.welcome).toBeVisible({ timeout: 30_000 });
    await expect(this.createJoinKutcom).toBeVisible();
  }

  /** Step through the tutorial if it shows. Returns the number of term cards seen. */
  async completeTutorialIfShown(): Promise<number> {
    if (!(await this.isShown(this.tutorialTitle, 6_000))) return 0;
    // Count "Next" taps until the last card ("Got it!"). The "N of 3" label isn't exposed on iOS.
    let cards = 0;
    while (cards < 6 && (await this.isShown(this.tutorialNext, 2_000)) && !(await this.isShown(this.gotIt, 300))) {
      cards++;
      await this.tutorialNext.tap();
    }
    await expect(this.tutorialDone).toBeVisible();
    await this.gotIt.tap();
    await expect(this.gotIt).toBeHidden();
    return cards;
  }

  readonly helpCoachmark = this.text('Tap the Heading to view Help text.');
  readonly slotRulesHeader = this.text('Before You Create/Join A Kutcom');

  /**
   * Tap "Create/Join Kutcom" until the slot-rules screen opens.
   * On a new account the first tap can be swallowed by the "Tap the Heading…" coach mark,
   * and the "Know Your Aabaa" tutorial may appear first. Returns the tutorial cards seen.
   */
  async openCreateJoinKutcom(): Promise<number> {
    let tutorialCards = 0;
    for (let attempt = 0; attempt < 4; attempt++) {
      await this.createJoinKutcom.tap();
      const next = this.tutorialTitle.or(this.slotRulesHeader);
      if (!(await this.isShown(next, 8_000))) continue; // tap was eaten by the coach mark
      if (await this.isShown(this.slotRulesHeader, 500)) return tutorialCards;
      tutorialCards += await this.completeTutorialIfShown();
    }
    await expect(this.slotRulesHeader).toBeVisible();
    return tutorialCards;
  }
}
