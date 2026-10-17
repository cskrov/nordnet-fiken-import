import { expect, test } from './setup';

test.describe('disclaimer', () => {
  test.use({ disclaimerShown: false });

  test('opens on the first visit and stays closed after being closed', async ({ page }) => {
    await page.goto('/');

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Info' })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Støttede Nordnet-transaksjoner' })).toBeVisible();

    for (const type of ['INNSKUDD', 'UTTAK INTERNET', 'KJØPT', 'SALG', 'UTBYTTE', 'KREDITRENTE', 'MVA']) {
      await expect(dialog.getByText(type, { exact: true })).toBeVisible();
    }

    await dialog.getByRole('button', { name: 'Lukk' }).click();
    await expect(dialog).toBeHidden();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Nordnet til Fiken' })).toBeVisible();
    await expect(page.getByRole('dialog')).toBeHidden();
  });
});

test('"Mer info" opens the info dialog, which closes with Escape', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('button', { name: 'Mer info' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Databehandling' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('the info dialog closes with a click on the backdrop, but not when a drag ends there', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Mer info' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  // Selecting text and releasing outside the dialog.
  await dialog.getByRole('heading', { name: 'Databehandling' }).hover();
  await page.mouse.down();
  await page.mouse.move(5, 5);
  await page.mouse.up();
  await expect(dialog).toBeVisible();

  await page.mouse.click(5, 5);
  await expect(dialog).toBeHidden();

  // It can be opened again.
  await page.getByRole('button', { name: 'Mer info' }).click();
  await expect(dialog).toBeVisible();
});
