import {
  expect,
  Fixture,
  getAccount,
  getFikenFile,
  getFikenFileNames,
  getTableRows,
  test,
  uploadEditedFile,
  uploadFiles,
} from './setup';

const AF = '18273645';
const LATE = '74859607';

const LATE_DEPOSIT_LINE = /^6000000001.*\r\n/m;

test('generates saldo for the months before and after the export', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, Fixture.AKSJEKONTO_JAN_JUN);

  const account = getAccount(page, AF);
  const fileName = (yearMonth: string) => `nordnet-aksje-_og_fondskonto-${AF}-${yearMonth}.fiken.csv`;

  await account.getByRole('button', { name: 'Generer saldo for desember 2024' }).click();
  await account.getByRole('button', { name: 'Generer saldo for november 2024' }).click();
  await account.getByRole('button', { name: 'Generer saldo for juli 2025' }).click();
  await account.getByRole('button', { name: 'Generer saldo for august 2025' }).click();

  await expect(account.getByRole('button', { name: 'Generer saldo for oktober 2024' })).toBeVisible();
  await expect(account.getByRole('button', { name: 'Generer saldo for september 2025' })).toBeVisible();

  expect(await getFikenFileNames(account)).toEqual(
    ['2024-11', '2024-12', '2025-01', '2025-02', '2025-03', '2025-04', '2025-05', '2025-06', '2025-07', '2025-08'].map(
      fileName,
    ),
  );

  // The generated months carry the saldo before the first and after the last transaction.
  const november = getFikenFile(account, fileName('2024-11'));
  await expect(november.locator('tbody tr')).toHaveCount(1);
  await expect(november.locator('tbody tr')).toContainText('generert-saldo-2024-11');
  await expect(november.locator('tbody tr')).toContainText('30. nov. 2024');

  const august = getFikenFile(account, fileName('2025-08'));
  await expect(august.locator('tbody tr')).toContainText('5 107,06 kr');

  // Only the outermost generated months can be removed, to prevent holes.
  const deleteButton = account.getByRole('button', { name: 'Slett', exact: true });
  await expect(deleteButton).toHaveCount(2);
  await expect(november.getByRole('button', { name: 'Slett', exact: true })).toBeVisible();
  await expect(august.getByRole('button', { name: 'Slett', exact: true })).toBeVisible();

  await november.getByRole('button', { name: 'Slett', exact: true }).click();
  await expect(november).toBeHidden();
  await expect(
    getFikenFile(account, fileName('2024-12')).getByRole('button', { name: 'Slett', exact: true }),
  ).toBeVisible();
  await expect(account.getByRole('button', { name: 'Generer saldo for november 2024' })).toBeVisible();

  await august.getByRole('button', { name: 'Slett', exact: true }).click();
  await expect(august).toBeHidden();
  await expect(
    getFikenFile(account, fileName('2025-07')).getByRole('button', { name: 'Slett', exact: true }),
  ).toBeVisible();
  await expect(deleteButton).toHaveCount(2);
});

test.describe('when the earliest transaction is booked after a later one', () => {
  // The fee is booked first, with 1 000 kr on the account before it. The dividend is traded earlier but booked after
  // the fee, so the saldo before the dividend is missing the 20 kr of the fee.
  const withoutDeposit = (text: string) => text.replace(LATE_DEPOSIT_LINE, '');

  const lateFileName = (yearMonth: string) => `nordnet-aksje-_og_fondskonto-${LATE}-${yearMonth}.fiken.csv`;

  const saldoRow = (date: string, yearMonth: string) =>
    // biome-ignore format: Table rows are easier to read on one line.
    ['1', date, LATE, LATE, 'Saldo', '', '1 000,00 kr', '0,00 kr', '0,00 kr', '1 000,00 kr', `generert-saldo-${yearMonth}`, 'Generert'];

  test('generates the previous months with the saldo before the first booked transaction', async ({ page }) => {
    await page.goto('/');
    await uploadEditedFile(page, Fixture.SENT_BOKFØRT, withoutDeposit);

    const account = getAccount(page, LATE);
    expect(await getFikenFileNames(account)).toEqual(['2024-12', '2025-01'].map(lateFileName));

    await account.getByRole('button', { name: 'Generer saldo for november 2024' }).click();
    await account.getByRole('button', { name: 'Generer saldo for oktober 2024' }).click();

    const november = getFikenFile(account, lateFileName('2024-11'));
    const october = getFikenFile(account, lateFileName('2024-10'));
    await expect(october).toBeVisible();

    expect(await getTableRows(november)).toEqual([saldoRow('30. nov. 2024', '2024-11')]);
    expect(await getTableRows(october)).toEqual([saldoRow('31. okt. 2024', '2024-10')]);
  });

  test('generates the previous month when both transactions are in the same month', async ({ page }) => {
    await page.goto('/');
    await uploadEditedFile(page, Fixture.SENT_BOKFØRT, (text) =>
      withoutDeposit(text).replace('\t2024-12-30\t', '\t2025-01-01\t'),
    );

    const account = getAccount(page, LATE);
    expect(await getFikenFileNames(account)).toEqual(['2025-01'].map(lateFileName));

    await account.getByRole('button', { name: 'Generer saldo for desember 2024' }).click();

    const december = getFikenFile(account, lateFileName('2024-12'));
    await expect(december).toBeVisible();

    expect(await getTableRows(december)).toEqual([saldoRow('31. des. 2024', '2024-12')]);
  });
});

test('renames the account, and uses the name in file names', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, Fixture.AKSJEKONTO_JAN_JUN);

  const account = getAccount(page, AF);
  await account.getByRole('button', { name: 'Aksje- og fondskonto' }).click();

  const nameInput = account.getByPlaceholder('Navn');
  await expect(nameInput).toBeFocused();
  await expect(nameInput).toHaveValue('Aksje- og fondskonto');

  // Escape cancels the edit.
  await nameInput.fill('Noe annet');
  await nameInput.press('Escape');
  await expect(nameInput).toBeHidden();
  await expect(account.getByRole('button', { name: 'Aksje- og fondskonto' })).toBeVisible();

  await account.getByRole('button', { name: 'Aksje- og fondskonto' }).click();
  await nameInput.fill('  Min   aksjekonto ');
  await nameInput.press('Enter');

  await expect(account.getByRole('button', { name: 'Min aksjekonto' })).toBeVisible();
  expect((await getFikenFileNames(account)).at(0)).toBe(`nordnet-min_aksjekonto-${AF}-2025-01.fiken.csv`);

  // The suggestions set the name directly.
  await account.getByRole('button', { name: 'Min aksjekonto' }).click();
  await account.getByRole('button', { name: 'Sparekonto' }).click();
  await expect(account.getByRole('button', { name: 'Sparekonto' })).toBeVisible();
  expect((await getFikenFileNames(account)).at(0)).toBe(`nordnet-sparekonto-${AF}-2025-01.fiken.csv`);

  await account.getByRole('button', { name: 'Sparekonto' }).click();
  await account.getByRole('button', { name: 'Lagre' }).click();
  await expect(account.getByRole('button', { name: 'Sparekonto' })).toBeVisible();

  // An empty name falls back to the account number.
  await account.getByRole('button', { name: 'Sparekonto' }).click();
  await nameInput.fill('');
  await nameInput.press('Enter');
  await expect(account.getByRole('button', { name: 'Legg til navn' })).toBeVisible();
  expect((await getFikenFileNames(account)).at(0)).toBe(`nordnet-${AF}-2025-01.fiken.csv`);

  await account.getByRole('button', { name: 'Legg til navn' }).click();
  await nameInput.fill('Langsiktig');
  await nameInput.press('Enter');

  // The name is remembered.
  await page.reload();
  await uploadFiles(page, Fixture.AKSJEKONTO_JAN_JUN);
  await expect(getAccount(page, AF).getByRole('button', { name: 'Langsiktig' })).toBeVisible();
  expect((await getFikenFileNames(getAccount(page, AF))).at(0)).toBe(`nordnet-langsiktig-${AF}-2025-01.fiken.csv`);
});

test('keeps generated months and an open name edit when files for other accounts change', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, Fixture.AKSJEKONTO_JAN_JUN);

  const account = getAccount(page, AF);
  await account.getByRole('button', { name: 'Generer saldo for juli 2025' }).click();

  const july = getFikenFile(account, `nordnet-aksje-_og_fondskonto-${AF}-2025-07.fiken.csv`);
  await expect(july).toContainText('generert-saldo-2025-07');

  await account.getByRole('button', { name: 'Aksje- og fondskonto' }).click();
  const nameInput = account.getByPlaceholder('Navn');
  await nameInput.fill('Halvferdig');

  await uploadFiles(page, Fixture.SPAREKONTO);
  await expect(getAccount(page, '29384756')).toBeVisible();
  await expect(july).toContainText('generert-saldo-2025-07');
  await expect(nameInput).toHaveValue('Halvferdig');
  await nameInput.press('Escape');

  // This export has transactions in July, so the generated month no longer applies.
  await uploadFiles(page, Fixture.AKSJEKONTO_MAI_AUG);
  await expect(july).toContainText('1000000011');
  await expect(july.locator('tbody tr')).toHaveCount(2);
  await expect(account.getByRole('button', { name: 'Slett', exact: true })).toHaveCount(0);
  await expect(account.getByRole('button', { name: 'Generer saldo for september 2025' })).toBeVisible();
});

test('drops generated months when a corrected export changes the saldo', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, Fixture.AKSJEKONTO_JAN_JUN);

  const account = getAccount(page, AF);
  const generateJuly = account.getByRole('button', { name: 'Generer saldo for juli 2025' });
  await generateJuly.click();

  const july = getFikenFile(account, `nordnet-aksje-_og_fondskonto-${AF}-2025-07.fiken.csv`);
  await expect(july.locator('tbody tr')).toContainText('5 107,06 kr');

  // The last transaction has the same id, but another amount and saldo.
  await uploadEditedFile(page, Fixture.AKSJEKONTO_JAN_JUN, (text) =>
    text.replace('\t-7,5\t', '\t-8\t').replace('\t5107,06\t', '\t5106,56\t'),
  );

  await expect(account).toContainText('5 106,56 kr');
  await expect(account).not.toContainText('5 107,06 kr');
  await expect(july).toBeHidden();

  await generateJuly.click();
  await expect(july.locator('tbody tr')).toContainText('5 106,56 kr');
});
