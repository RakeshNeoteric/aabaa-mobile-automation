import { expect } from '@mobilewright/test';
import { BasePage } from './base.page';

/** First-launch "Select Language" screen. Languages are loaded from the server. */
export class LanguagePage extends BasePage {
  static readonly LANGUAGES = ['English', 'हिंदी', 'తెలుగు', 'ಕನ್ನಡ', 'தமிழ்', 'മലയാളം', 'বাংলা'];

  readonly header = this.screen.getByText('Select Language', { exact: true });
  readonly applyButton = this.screen.getByText('Apply Language', { exact: true });

  language(name: string) {
    return this.screen.getByText(name, { exact: true });
  }

  async expectLoaded() {
    await expect(this.header).toBeVisible({ timeout: 60_000 }); // cold start ~25s
    // Cards show grey skeletons until the API responds.
    await expect(this.language('English')).toBeVisible({ timeout: 30_000 });
  }

  async choose(name = 'English') {
    await this.language(name).tap();
    await this.applyButton.tap();
  }
}
