import { expect, test, type Page } from '@playwright/test';

const password = 'Password123!';
const unique = () => Math.random().toString(36).slice(2, 10);

async function register(page: Page, name: string, email: string, org: string) {
  await page.goto('/auth/register');
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByLabel('Organization name (optional)').fill(org);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');
}

test.describe('admin smoke test', () => {
  test('sign up, rename the organization, theme and sign back in', async ({ page }) => {
    const email = `owner-${unique()}@e2e.test`;
    await register(page, 'Sam Smoke', email, `Smoke ${unique()}`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Sam');

    // Rename the organization; the sidebar follows
    const renamed = `Renamed ${unique()}`;
    await page.locator('mat-nav-list').getByRole('link', { name: 'Organization' }).click();
    await page.getByLabel('Name').fill(renamed);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('.org-name')).toHaveText(renamed);

    // Dark mode sticks across a reload
    await page.getByRole('button', { name: 'Appearance' }).click();
    await page.getByRole('menuitem', { name: 'Dark' }).click();
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/theme-dark/);

    // Sign out and back in
    await page.locator('.user-button').click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/auth\/login/);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL('/');
    await expect(page.locator('.org-name')).toHaveText(renamed);
  });

  test('fits on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await register(page, 'Pat Phone', `phone-${unique()}@e2e.test`, `Phone ${unique()}`);
    await page.goto('/account');
    await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('wrong password shows an error', async ({ page }) => {
    await page.goto('/auth/login');
    await page.getByLabel('Email').fill(`nobody-${unique()}@e2e.test`);
    await page.getByLabel('Password').fill('wrong-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Incorrect email or password')).toBeVisible();
  });
});
