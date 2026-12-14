import { expect, Fixture, getAccount, getFikenFile, getFikenFileNames, test, uploadFiles } from './setup';

const AF = '18273645';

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
