import { test, expect } from '@playwright/test';

// An example to show the setup works. Replace it with your own tests.
test('the order page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('order-id')).toBeVisible();
});
