import { dropFiles, expect, Fixture, getAccount, test, uploadEditedFile, uploadFiles } from './setup';

const EMPTY_TEXT = 'Dra og slipp CSV-filer fra Nordnet hvor som helst.';

test('shows the uploaded Nordnet export', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(EMPTY_TEXT)).toBeVisible();

  await uploadFiles(page, Fixture.AKSJEKONTO_JAN_JUN);

  await expect(page.getByText(EMPTY_TEXT)).toBeHidden();

  const nordnetFile = page.getByRole('button', { name: 'aksjekonto-2025-01-06.csv (10 linjer)' });
  await expect(nordnetFile).toBeVisible();

  // The raw table is collapsed until the file is expanded.
  await expect(page.getByRole('columnheader', { name: 'Transaksjonstekst' })).toBeHidden();
  await nordnetFile.click();

  const table = page.locator('table').filter({ has: page.getByRole('columnheader', { name: 'Transaksjonstekst' }) });
  await expect(table.locator('tbody tr')).toHaveCount(10);
  await expect(table.locator('tbody tr').first()).toContainText('1000000010');
  await expect(table.locator('tbody tr').first()).toContainText('MVA plattformavgift mai');

  await nordnetFile.click();
  await expect(table).toBeHidden();
});

test('accepts files dropped on the page', async ({ page }) => {
  await page.goto('/');

  await dropFiles(page, Fixture.SPAREKONTO, Fixture.UKJENT_TYPE_OG_HULL);

  await expect(page.getByRole('button', { name: 'sparekonto.csv (4 linjer)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'ukjent-type-og-hull.csv (3 linjer)' })).toBeVisible();
  await expect(getAccount(page, '29384756')).toBeVisible();
  await expect(getAccount(page, '47586930')).toBeVisible();
});

test('replaces a file uploaded again with the same name', async ({ page }) => {
  await page.goto('/');

  await uploadFiles(page, Fixture.SPAREKONTO);
  await dropFiles(page, Fixture.SPAREKONTO);

  await expect(page.getByRole('button', { name: 'sparekonto.csv (4 linjer)' })).toHaveCount(1);
  await expect(getAccount(page, '29384756').locator('tbody tr')).toHaveCount(4);
});

test('removes one file, and then all files', async ({ page }) => {
  await page.goto('/');

  await uploadFiles(page, Fixture.AKSJEKONTO_JAN_JUN, Fixture.SPAREKONTO, Fixture.UKJENT_TYPE_OG_HULL);
  await expect(page.locator('section.rounded-xl')).toHaveCount(3);

  // The delete button is the last button in the file's heading.
  await page
    .getByRole('heading')
    .filter({ has: page.getByRole('button', { name: 'sparekonto.csv (4 linjer)' }) })
    .getByRole('button')
    .last()
    .click();

  await expect(page.getByRole('button', { name: 'sparekonto.csv (4 linjer)' })).toBeHidden();
  await expect(getAccount(page, '29384756')).toBeHidden();
  await expect(page.locator('section.rounded-xl')).toHaveCount(2);

  await page.getByRole('button', { name: 'Slett alle' }).click();

  await expect(page.locator('section.rounded-xl')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Fiken', exact: true })).toBeHidden();
  await expect(page.getByText(EMPTY_TEXT)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Slett alle' })).toBeHidden();
});

test('rejects invalid files, and adds the valid files from the same upload', async ({ page }) => {
  await page.goto('/');

  await uploadFiles(page, Fixture.UGYLDIG_BELØP, Fixture.SPAREKONTO, Fixture.IKKE_NORDNET);

  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Disse filene ble ikke lagt til:');
  const rejectedFiles = dialog.getByRole('listitem');
  await expect(rejectedFiles).toHaveCount(2);
  await expect(rejectedFiles.first()).toHaveText('ugyldig-belop.csvUgyldig verdi på linje 3.');
  await expect(rejectedFiles.last()).toContainText('ikke-nordnet.csv');
  await expect(rejectedFiles.last()).toContainText(
    'Filen ser ikke ut til å være en transaksjonseksport fra Nordnet. Mangler kolonner i eksport fra Nordnet: Id,',
  );
  await dialog.getByRole('button', { name: 'Lukk' }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByRole('button', { name: 'sparekonto.csv (4 linjer)' })).toBeVisible();
  await expect(getAccount(page, '29384756')).toBeVisible();
  await expect(page.getByRole('button', { name: 'ugyldig-belop.csv' })).toBeHidden();

  // The same file can be uploaded again.
  await uploadFiles(page, Fixture.UGYLDIG_BELØP);
  await expect(dialog).toContainText('Denne filen ble ikke lagt til:');
  await dialog.getByRole('button', { name: 'Lukk' }).click();
  await expect(dialog).toBeHidden();

  await uploadFiles(page, Fixture.UGYLDIG_BELØP);
  await expect(dialog).toContainText('Denne filen ble ikke lagt til:');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('rejects a file with a transaction without an id', async ({ page }) => {
  await page.goto('/');

  await uploadEditedFile(page, Fixture.SPAREKONTO, (text) => text.replace('2000000002', ''));

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('listitem')).toHaveText('sparekonto.csvUgyldig verdi på linje 4.');
  await dialog.getByRole('button', { name: 'Lukk' }).click();
  await expect(page.getByText(EMPTY_TEXT)).toBeVisible();
});

test('counts blank lines when reporting the line of an invalid value', async ({ page }) => {
  await page.goto('/');

  // A blank line after the headers moves the invalid amount from line 3 to line 4.
  await uploadEditedFile(page, Fixture.UGYLDIG_BELØP, (text) => text.replace('\r\n', '\r\n\r\n'));

  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveText('ugyldig-belop.csvUgyldig verdi på linje 4.');
});

test('rejects empty files, and adds the valid files from the same upload', async ({ page }) => {
  await page.goto('/');

  const dialog = page.getByRole('dialog');

  await uploadFiles(page, Fixture.TOM);
  await expect(dialog.getByRole('listitem')).toHaveText('tom.csvFilen er tom.');
  await dialog.getByRole('button', { name: 'Lukk' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(EMPTY_TEXT)).toBeVisible();

  await uploadFiles(page, Fixture.TOM, Fixture.SPAREKONTO);
  await expect(dialog.getByRole('listitem')).toHaveText('tom.csvFilen er tom.');
  await dialog.getByRole('button', { name: 'Lukk' }).click();
  await expect(page.getByRole('button', { name: 'sparekonto.csv (4 linjer)' })).toBeVisible();
  await expect(page.locator('section.rounded-xl')).toHaveCount(1);
});
