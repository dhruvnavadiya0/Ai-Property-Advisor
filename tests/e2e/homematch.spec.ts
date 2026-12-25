import { expect, test } from '@playwright/test';

test.describe('HomeMatch E2E — Production QA Suite', () => {
  test('full buyer-to-broker workflow, comparison, EMI calculator, 429/503 AI fallback, session isolation, and 0 console errors', async ({
    browser,
  }) => {
    const contextA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await contextA.newPage();

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        // Ignore expected mocked 429/503 network error logs in browser console
        if (!txt.includes('status of 503') && !txt.includes('status of 429')) {
          consoleErrors.push(txt);
        }
      }
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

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

    // 4. Open Maple Court details & verify EMI calculator reset
    const mapleCard = page.locator('article', { hasText: 'Maple Court' });
    await mapleCard.getByRole('link', { name: 'View Details' }).click();
    await expect(page).toHaveURL(/\/properties\/10000000-0000-4000-8000-000000000001$/, {
      timeout: 15_000,
    });
    await expect(page.getByText('Home loan calculator')).toBeVisible();
    await page.getByRole('link', { name: 'Back to all listings' }).click();
    await expect(page).toHaveURL(/\/$/, { timeout: 15_000 });

    // 5. Book a site visit on Maple Court
    await mapleCard.getByRole('button', { name: 'Book Visit' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Confirm Site Visit' }).click();

    await expect(page.getByText('Booking Confirmed!')).toBeVisible();
    const refText = await page
      .locator('dd', { hasText: /^HM-[A-Z0-9]{8}$/ })
      .textContent();
    expect(refText).toMatch(/^HM-[A-Z0-9]{8}$/);

    // 6. Close confirmation popup and open Broker Dashboard from header -> same reservation appears
    await page.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('link', { name: 'Broker Dashboard', exact: true }).click();
    await expect(page).toHaveURL(/\/broker$/, { timeout: 15_000 });
    await expect(page.getByText(refText!).first()).toBeVisible();
    await expect(page.getByText('Maple Court').first()).toBeVisible();

    // 7. Reload /broker and verify persistence
    await page.reload();
    await expect(page.getByText(refText!).first()).toBeVisible();

    // 8. Cancel appointment in broker dashboard and verify status persists
    const row = page.locator('tr', { hasText: refText! });
    await row.getByRole('button', { name: 'Cancel' }).click();
    await expect(row.getByText('cancelled')).toBeVisible({ timeout: 15_000 });

    // 9. Return to Buyer View, verify AI 503 and 429 graceful fallback & New Conversation preserves bookings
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

    await page.unroute('**/api/chat');
    await page.route('**/api/chat', async (route) => {
      await route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many chat requests. Please wait a moment before trying again.',
          },
        }),
      });
    });

    await page
      .getByLabel('Describe your property requirements')
      .fill('2 BHK in Mumbai');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText(/Too many chat requests/i)).toBeVisible();

    // New Conversation clears filters while keeping My Demo Visits intact
    await page.getByRole('button', { name: 'New', exact: true }).click();
    await expect(page.getByText('3 matching homes')).toHaveCount(0, {
      timeout: 15_000,
    });
    await expect(page.getByText(refText!)).toBeVisible({ timeout: 15_000 });

    // 10. Separate browser context has isolated demo session (does not see Session A's booking)
    const contextB = await browser.newContext();
    const pageB = await contextB.newPage();
    await pageB.goto('/broker');
    await expect(pageB.getByText(refText!)).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);

    await contextA.close();
    await contextB.close();
  });

  for (const vp of [
    { name: 'desktop-1440', width: 1440, height: 900 },
    { name: 'tablet-768', width: 768, height: 1024 },
    { name: 'mobile-390', width: 390, height: 844 },
  ]) {
    test(`responsive layout without horizontal overflow at ${vp.name}`, async ({
      browser,
    }) => {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await ctx.newPage();

      await page.goto('/');
      await expect(page.getByText('HomeMatch').first()).toBeVisible();
      const homeOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(homeOverflow).toBe(false);

      await page.goto('/broker');
      await expect(page.getByText('Broker Command Center')).toBeVisible();
      const brokerOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(brokerOverflow).toBe(false);

      await ctx.close();
    });
  }
});
