import { expect, test } from '@playwright/test';

test.describe('Bodyverse 3 Happy Paths', () => {
  test('1. Onboarding -> Twin Crunch causal threads -> Outside +90d Future-You', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Understand cause and effect inside your body')).toBeVisible();
    await page.getByRole('button', { name: 'Skip to twin' }).click();

    await expect(page.getByRole('heading', { name: 'Internal Physiological Plate' })).toBeVisible();

    // Scrub to Exam Crunch (-11d) and inspect Nervous system
    await page.getByRole('button', { name: 'Crunch (-11d)' }).click();
    await page.getByRole('button', { name: /Nervous system:/i }).click();
    await expect(page.getByRole('heading', { name: 'Nervous System' })).toBeVisible();

    // Switch to Outside +90d Future-You
    await page.getByRole('button', { name: 'Outside' }).click();
    await page.getByRole('button', { name: '+90d' }).click();
    await expect(page.getByRole('heading', { name: 'External & Future-You Plate' })).toBeVisible();
    await expect(page.getByText(/\+90 days projected/i)).toBeVisible();
  });

  test('2. Today 20-second log -> free-text parser -> save -> undo', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip to twin' }).click();
    await page.getByRole('button', { name: 'Today', exact: true }).click();

    await expect(page.getByRole('heading', { name: '20-Second Daily Log' })).toBeVisible();
    const input = page.getByPlaceholder(/slept 5\.5 hrs/i);
    await input.fill('slept 5.5 hrs, 3 coffees til 6pm, stressed 8/10, 4200 steps');
    await page.getByRole('button', { name: 'Parse to draft' }).click();

    await expect(page.getByText(/Parsed into draft below for your review/i)).toBeVisible();
    await page.getByRole('button', { name: 'Save daily log' }).click();
    await expect(page.getByText(/Saved .* and updated your twin/i)).toBeVisible();

    // Undo should be available and revert cleanly
    await page.getByRole('button', { name: 'Undo edit' }).click();
  });

  test('3. What-if counterfactuals -> Patterns correlations & experiments -> Settings calibration', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip to twin' }).click();

    await page.getByRole('button', { name: 'What-if' }).click();
    await expect(page.getByRole('heading', { name: 'What-If Counterfactual Timeline' })).toBeVisible();
    await page.getByRole('button', { name: 'Ideal recovery preset' }).click();
    await expect(page.getByText(/Peak recovery delta:/i)).toBeVisible();

    await page.getByRole('button', { name: 'Patterns' }).click();
    await expect(page.getByRole('heading', { name: 'Observed Data Patterns' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Self-Experiments (N-of-1)' })).toBeVisible();
    await page.getByRole('button', { name: 'Start experiment' }).click();

    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: 'Personal Calibration' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'How the twin thinks' })).toBeVisible();
  });
});
