import { expect } from '@mobilewright/test';
import { BasePage } from './base.page';

/**
 * Example page object. Replace the locators with the ones from YOUR app:
 * run `npm run inspect`, click an element, and copy its locator.
 *
 * Locator priority: getByTestId (Android resource-id, the part after ":id/")
 *   > getByLabel / getByText > getByRole.
 */
export class LoginPage extends BasePage {
  readonly email = this.screen.getByTestId('email');
  readonly password = this.screen.getByTestId('password');
  readonly signInButton = this.screen.getByRole('button', { name: /sign in|log in/i });
  readonly errorMessage = this.screen.getByTestId('error_message');

  async expectLoaded() {
    await expect(this.signInButton).toBeVisible();
  }

  async login(email: string, password: string) {
    await this.email.fill(email);
    await this.password.fill(password, { mask: true }); // hides the password in reports
    await this.signInButton.tap();
  }
}
