import { expect, test } from '@playwright/test';

test.describe('HomeMatch E2E — No-Login Buyer & Broker Flow', () => {
  test('direct main page load, deterministic filtering, comparison, booking, broker persistence, AI fallback, and session isolation', async ({
    browser,
  }) => {
    const contextA = await browser.newContext();
    const page = await contextA.newPage();

    // 1. Opens directly at / without any login, signup, or onboarding screen
    await page.goto('/');
    await expect(page.getByText('HomeMatch').first()).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Broker Dashboard', exact: true })
    ).toBeVisible();
    await expect(page.locator('article').first()).toBeVisible();

    // 2. Filter Thane, 2 BHK, Up to ₹1.2 Cr, Parking -> exact 3 matches
    await page.getByLabel('Filter by area').selectOption('Thane');
    await page.getByLabel('Filter by BHK').selectOption('2');
    await page.getByLabel('Filter by max budget').selectOption('12000000');
    await page.getByRole('button', { name: 'Parking', exact: true }).click();

    await expect(page.getByText('3 matching homes')).toBeVisible();
    await expect(page.getByText('Maple Court')).toBeVisible();
    await expect(page.getByText('Cedar Heights')).toBeVisible();
    await expect(page.getByText('Oak Vista')).toBeVisible();

    // 3. Compare 2 properties side-by-side
    await page.getByRole('button', { name: 'Compare Maple Court' }).click();
    await page.getByRole('button', { name: 'Compare Cedar Heights' }).click();
    await page.getByRole('button', { name: 'Compare', exact: true }).click();
    await expect(
      page.getByText('Side-by-Side Property Comparison (2)')
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close comparison' }).click();

    // 4. Book a site visit on Maple Court
    const mapleCard = page.locator('article', { hasText: 'Maple Court' });
    await mapleCard.getByRole('button', { name: 'Book Visit' }).click();

    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Confirm Site Visit' }).click();

    await expect(page.getByText('Booking Confirmed!')).toBeVisible();
    const refText = await page
      .locator('dd', { hasText: /^HM-[A-Z0-9]{8}$/ })
      .textContent();
    expect(refText).toMatch(/^HM-[A-Z0-9]{8}$/);

    // 5. Close confirmation popup and open Broker Dashboard from header -> same reservation appears
    await page.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('link', { name: 'Broker Dashboard', exact: true }).click();
    await expect(page).toHaveURL(/\/broker$/, { timeout: 15_000 });
    await expect(page.getByText(refText!).first()).toBeVisible();
    await expect(page.getByText('Maple Court').first()).toBeVisible();

    // 6. Reload /broker and verify persistence
    await page.reload();
    await expect(page.getByText(refText!).first()).toBeVisible();

    // 7. Cancel appointment in broker dashboard and verify status persists
    const row = page.locator('tr', { hasText: refText! });
    await row.getByRole('button', { name: 'Cancel' }).click();
    await expect(row.getByText('cancelled')).toBeVisible({ timeout: 15_000 });

    // 8. Return to Buyer View, verify AI 503 graceful fallback & New Conversation preserves bookings
    await page.getByRole('link', { name: 'Back to Buyer View' }).click();
    await expect(page).toHaveURL(/\/$/, { timeout: 15_000 });

    await page.route('**/api/chat', async (route) => {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'AI_PROVIDER_UNAVAILABLE',
            message: 'AI assistant is currently unavailable. Manual filters remain active.',
          },
        }),
      });
    });

    await page
      .getByLabel('Describe your property requirements')
      .fill('2 BHK in Thane');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(
      page.getByText(/AI assistant is currently unavailable/i)
    ).toBeVisible();

    // New Conversation clears filters while keeping My Demo Visits intact
    await page.getByRole('button', { name: 'New', exact: true }).click();
    await expect(page.getByText('3 matching homes')).toHaveCount(0, {
      timeout: 15_000,
    });
    await expect(page.getByText(refText!)).toBeVisible({ timeout: 15_000 });

    // 9. Separate browser context has isolated demo session (does not see Session A's booking)
    const contextB = await browser.newContext();
    const pageB = await contextB.newPage();
    await pageB.goto('/broker');
    await expect(pageB.getByText(refText!)).toHaveCount(0);

    await contextA.close();
    await contextB.close();
  });
});
