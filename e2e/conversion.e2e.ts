import {
  download,
  expect,
  expectConsoleError,
  Fixture,
  fikenCsv,
  getAccount,
  getFikenFile,
  getFikenFileNames,
  getTableRows,
  test,
  uploadEditedFile,
  uploadFiles,
} from './setup';

const AF = '18273645';
const SPK = '29384756';
const OTHER = '47586930';
const NEW_YEAR = '56473829';
const LATE = '74859607';
const GAP = '83940516';

const JANUARY_PURCHASE_LINE = /^1000000002.*\r\n/m;

const afFileName = (month: string) => `nordnet-aksje-_og_fondskonto-${AF}-2025-${month}.fiken.csv`;

test('converts a Nordnet export to monthly Fiken files', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, Fixture.AKSJEKONTO_JAN_JUN);

  await expect(page.getByRole('heading', { name: 'Fiken', exact: true })).toBeVisible();

  const account = getAccount(page, AF);
  // Detected from the trades and dividends.
  await expect(account.getByRole('button', { name: 'Aksje- og fondskonto' })).toBeVisible();

  // March has no transactions, so it is generated to carry the saldo.
  expect(await getFikenFileNames(account)).toEqual(['01', '02', '03', '04', '05', '06'].map(afFileName));

  expect(await getTableRows(getFikenFile(account, afFileName('01')))).toEqual([
    // biome-ignore format: Table rows are easier to read on one line.
    ['1', '06. jan. 2025', '[12345678903]', AF, 'Innskudd fra konto 12345678903', '', '0,00 kr', '0,00 kr', '10 000,00 kr', '10 000,00 kr', '1000000001', 'aksjekonto-2025-01-06.csv (10)'],
    // biome-ignore format: Table rows are easier to read on one line.
    ['2', '08. jan. 2025', AF, AF, 'Kjøp av Equinor (NO0010096985)', 'NO0010096985', '10 000,00 kr', '1 010,00 kr', '0,00 kr', '8 990,00 kr', '1000000002', 'aksjekonto-2025-01-06.csv (9)'],
    // biome-ignore format: Table rows are easier to read on one line.
    ['3', '15. jan. 2025', AF, AF, 'Kjøp av DNB Global Indeks A (NO0010582984)', 'NO0010582984', '8 990,00 kr', '2 000,00 kr', '0,00 kr', '6 990,00 kr', '1000000003', 'aksjekonto-2025-01-06.csv (8)'],
    // biome-ignore format: Table rows are easier to read on one line.
    ['4', '30. jan. 2025', AF, 'Ikke relevant', 'Plattformavgift januar', '', '6 990,00 kr', '20,00 kr', '0,00 kr', '6 970,00 kr', '1000000004', 'aksjekonto-2025-01-06.csv (7)'],
    // biome-ignore format: Table rows are easier to read on one line.
    ['5', '31. jan. 2025', AF, AF, 'Saldo', '', '6 970,00 kr', '0,00 kr', '0,00 kr', '6 970,00 kr', 'generert-saldo-2025-01', 'Generert'],
  ]);

  const march = getFikenFile(account, afFileName('03'));
  expect(await getTableRows(march)).toEqual([
    // biome-ignore format: Table rows are easier to read on one line.
    ['1', '31. mars 2025', AF, AF, 'Saldo', '', '7 093,45 kr', '0,00 kr', '0,00 kr', '7 093,45 kr', 'generert-saldo-2025-03', 'Generert'],
  ]);

  // The whole month is generated, which is explained in a dialog.
  await march.locator('header').getByRole('button', { name: 'Generert' }).click();
  await expect(page.getByRole('dialog')).toContainText('Denne måneden er fylt inn for at Fiken skal kunne avstemme');
  await page.getByRole('dialog').getByRole('button', { name: 'Lukk' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  expect(await getTableRows(getFikenFile(account, afFileName('06')))).toEqual([
    // biome-ignore format: Table rows are easier to read on one line.
    ['1', '02. juni 2025', AF, 'Ikke relevant', 'Plattformavgift mai', '', '5 144,56 kr', '30,00 kr', '0,00 kr', '5 114,56 kr', '1000000009', 'aksjekonto-2025-01-06.csv (2)'],
    // biome-ignore format: Table rows are easier to read on one line.
    ['2', '02. juni 2025', AF, 'Ikke relevant', 'MVA', '', '5 114,56 kr', '7,50 kr', '0,00 kr', '5 107,06 kr', '1000000010', 'aksjekonto-2025-01-06.csv (1)'],
    // biome-ignore format: Table rows are easier to read on one line.
    ['3', '30. juni 2025', AF, AF, 'Saldo', '', '5 107,06 kr', '0,00 kr', '0,00 kr', '5 107,06 kr', 'generert-saldo-2025-06', 'Generert'],
  ]);
});

test('downloads one month, and detects changes after the download', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, Fixture.AKSJEKONTO_JAN_JUN);

  const january = getFikenFile(getAccount(page, AF), afFileName('01'));
  const badge = january.locator('header span.text-sm');
  await expect(badge).toBeHidden();

  const { fileName, content } = await download(january.getByRole('button', { name: 'Last ned', exact: true }));

  expect(fileName).toBe(afFileName('01'));
  expect(content).toBe(
    fikenCsv(
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-01-06', '12345678903', AF, 'Innskudd fra konto 12345678903', '', '0,00', '0,00', '10000,00', '10000,00', '1000000001'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-01-08', AF, AF, 'Kjøp av Equinor (NO0010096985)', 'NO0010096985', '10000,00', '1010,00', '0,00', '8990,00', '1000000002'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-01-15', AF, AF, 'Kjøp av DNB Global Indeks A (NO0010582984)', 'NO0010582984', '8990,00', '2000,00', '0,00', '6990,00', '1000000003'],
      ['2025-01-30', AF, '', 'Plattformavgift januar', '', '6990,00', '20,00', '0,00', '6970,00', '1000000004'],
      ['2025-01-31', AF, AF, 'Saldo', '', '6970,00', '0,00', '0,00', '6970,00', 'generert-saldo-2025-01'],
    ),
  );

  await expect(badge).toHaveText('Lastet ned 15. jan. 2026 12:00');

  // Changing the account number changes the content of the file.
  const accountInput = january.locator('tbody input');
  await accountInput.fill('11112233334');
  await expect(january.locator('tbody tr').first()).toContainText('Innskudd fra konto 11112233334');
  await expect(badge).toHaveText('Endret siden 15. jan. 2026 12:00');

  await accountInput.fill('12345678903');
  await expect(badge).toHaveText('Lastet ned 15. jan. 2026 12:00');

  // The download is remembered.
  await page.reload();
  await uploadFiles(page, Fixture.AKSJEKONTO_JAN_JUN);
  await expect(getFikenFile(getAccount(page, AF), afFileName('01')).locator('header span.text-sm')).toHaveText(
    'Lastet ned 15. jan. 2026 12:00',
  );
});

test('combines overlapping exports and downloads all months in one file', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, Fixture.AKSJEKONTO_JAN_JUN, Fixture.AKSJEKONTO_MAI_AUG);

  const account = getAccount(page, AF);
  expect(await getFikenFileNames(account)).toEqual(['01', '02', '03', '04', '05', '06', '07', '08'].map(afFileName));

  // May and June are in both exports, but each transaction is only included once.
  await expect(getFikenFile(account, afFileName('06')).locator('tbody tr')).toHaveCount(3);

  const { fileName, content } = await download(account.getByRole('button', { name: 'Last ned alle i én fil' }));

  expect(fileName).toBe(`nordnet-aksje-_og_fondskonto-${AF}-2025-01-08.fiken.csv`);
  expect(content).toBe(
    fikenCsv(
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-01-06', '12345678903', AF, 'Innskudd fra konto 12345678903', '', '0,00', '0,00', '10000,00', '10000,00', '1000000001'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-01-08', AF, AF, 'Kjøp av Equinor (NO0010096985)', 'NO0010096985', '10000,00', '1010,00', '0,00', '8990,00', '1000000002'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-01-15', AF, AF, 'Kjøp av DNB Global Indeks A (NO0010582984)', 'NO0010582984', '8990,00', '2000,00', '0,00', '6990,00', '1000000003'],
      ['2025-01-30', AF, '', 'Plattformavgift januar', '', '6990,00', '20,00', '0,00', '6970,00', '1000000004'],
      ['2025-01-31', AF, AF, 'Saldo', '', '6970,00', '0,00', '0,00', '6970,00', 'generert-saldo-2025-01'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-02-13', '', AF, 'Utbytte fra Equinor (NO0010096985)', 'NO0010096985', '6970,00', '0,00', '123,45', '7093,45', '1000000005'],
      ['2025-02-28', AF, AF, 'Saldo', '', '7093,45', '0,00', '0,00', '7093,45', 'generert-saldo-2025-02'],
      ['2025-03-31', AF, AF, 'Saldo', '', '7093,45', '0,00', '0,00', '7093,45', 'generert-saldo-2025-03'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-04-10', AF, AF, 'Salg av Equinor (NO0010096985)', 'NO0010096985', '7093,45', '0,00', '990,00', '8083,45', '1000000006'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-04-22', AF, '12345678903', 'Uttak til konto 12345678903', '', '8083,45', '3000,00', '0,00', '5083,45', '1000000007'],
      ['2025-04-30', AF, AF, 'Saldo', '', '5083,45', '0,00', '0,00', '5083,45', 'generert-saldo-2025-04'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-05-20', '', AF, 'Utbytte fra Equinor (NO0010096985)', 'NO0010096985', '5083,45', '0,00', '61,11', '5144,56', '1000000008'],
      ['2025-05-31', AF, AF, 'Saldo', '', '5144,56', '0,00', '0,00', '5144,56', 'generert-saldo-2025-05'],
      ['2025-06-02', AF, '', 'Plattformavgift mai', '', '5144,56', '30,00', '0,00', '5114,56', '1000000009'],
      ['2025-06-02', AF, '', 'MVA', '', '5114,56', '7,50', '0,00', '5107,06', '1000000010'],
      ['2025-06-30', AF, AF, 'Saldo', '', '5107,06', '0,00', '0,00', '5107,06', 'generert-saldo-2025-06'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-07-15', AF, AF, 'Kjøp av Nordnet Indeksfond Norge (NO0010685356)', 'NO0010685356', '5107,06', '1000,00', '0,00', '4107,06', '1000000011'],
      ['2025-07-31', AF, AF, 'Saldo', '', '4107,06', '0,00', '0,00', '4107,06', 'generert-saldo-2025-07'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-08-21', '', AF, 'Utbytte fra Equinor (NO0010096985)', 'NO0010096985', '4107,06', '0,00', '66,67', '4173,73', '1000000012'],
      ['2025-08-31', AF, AF, 'Saldo', '', '4173,73', '0,00', '0,00', '4173,73', 'generert-saldo-2025-08'],
    ),
  );

  // Downloading all months marks each month as downloaded.
  await expect(account.locator('section > header span.text-sm')).toHaveText(
    Array.from({ length: 8 }, () => 'Lastet ned 15. jan. 2026 12:00'),
  );
});

test('requires an account number for deposits, and remembers it', async ({ page }) => {
  expectConsoleError('Én linje mangler kontonummer.');
  await page.goto('/');
  await uploadFiles(page, Fixture.SPAREKONTO);

  const account = getAccount(page, SPK);
  // No trades, so it is detected as a savings account.
  await expect(account.getByRole('button', { name: 'Sparekonto' })).toBeVisible();

  const march = getFikenFile(account, `nordnet-sparekonto-${SPK}-2025-03.fiken.csv`);
  const deposit = march.locator('tbody tr').first();
  await expect(deposit).toContainText('INNSKUDD');
  await expect(deposit.locator('input')).toHaveValue('');

  // Downloading without the account number fails.
  await march.getByRole('button', { name: 'Last ned', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Feil' })).toBeVisible();
  await expect(dialog).toContainText('Én linje mangler kontonummer.');
  await dialog.getByRole('button', { name: 'Lukk' }).click();
  await expect(dialog).toBeHidden();

  await deposit.locator('input').fill('11112233334');
  await expect(deposit).toContainText('Innskudd fra konto 11112233334');

  const { fileName, content } = await download(march.getByRole('button', { name: 'Last ned', exact: true }));

  expect(fileName).toBe(`nordnet-sparekonto-${SPK}-2025-03.fiken.csv`);
  expect(content).toBe(
    fikenCsv(
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-03-03', '11112233334', SPK, 'Innskudd fra konto 11112233334', '', '0,00', '0,00', '2000,00', '2000,00', '2000000001'],
      ['2025-03-31', '', SPK, 'Kreditrente', '', '2000,00', '0,00', '3,21', '2003,21', '2000000002'],
    ),
  );

  await page.reload();
  await uploadFiles(page, Fixture.SPAREKONTO);

  const reloadedDeposit = getFikenFile(getAccount(page, SPK), `nordnet-sparekonto-${SPK}-2025-03.fiken.csv`)
    .locator('tbody tr')
    .first();
  await expect(reloadedDeposit.locator('input')).toHaveValue('11112233334');
  await expect(reloadedDeposit).toContainText('Innskudd fra konto 11112233334');
});

test('warns about unknown transaction types and unexpected saldo', async ({ page }) => {
  expectConsoleError('En eller flere linjer har uventet saldo.');
  expectConsoleError('Én linje har ukjent transaksjonstype: «TILDELING INNLEGG RE».');
  await page.goto('/');
  await uploadFiles(page, Fixture.UKJENT_TYPE_OG_HULL);

  const account = getAccount(page, OTHER);
  const fileName = (month: string) => `nordnet-aksje-_og_fondskonto-${OTHER}-2025-${month}.fiken.csv`;
  expect(await getFikenFileNames(account)).toEqual(['01', '02', '03'].map(fileName));

  const dialog = page.getByRole('dialog');

  // February is missing from the export, and the saldo in March does not add up.
  const february = getFikenFile(account, fileName('02'));
  await february.getByRole('button', { name: 'Uventet saldo' }).click();
  await expect(dialog).toContainText('Har du glemt å laste opp en fil fra Nordnet?');
  await dialog.getByRole('button', { name: 'Lukk' }).click();

  await february.getByRole('button', { name: 'Last ned', exact: true }).click();
  await expect(dialog).toContainText('En eller flere linjer har uventet saldo.');
  await dialog.getByRole('button', { name: 'Lukk' }).click();
  await expect(dialog).toBeHidden();

  const march = getFikenFile(account, fileName('03'));
  await march.locator('header').getByRole('button', { name: '1 ukjent type' }).click();
  await expect(dialog).toContainText('Denne måneden inneholder transaksjoner med ukjent type:');
  await expect(dialog).toContainText('TILDELING INNLEGG RE');
  await dialog.getByRole('button', { name: 'Lukk' }).click();

  await expect(march.locator('tbody tr').nth(1)).toContainText('TILDELING TEGNINGSRETTER');

  await march.getByRole('button', { name: 'Last ned', exact: true }).click();
  await expect(dialog).toContainText('Én linje har ukjent transaksjonstype: «TILDELING INNLEGG RE».');
  await dialog.getByRole('button', { name: 'Lukk' }).click();
  await expect(dialog).toBeHidden();
});

test('exports across a year boundary, in date order and with every column intact', async ({ page }) => {
  expectConsoleError('2 linjer mangler kontonummer.');
  expectConsoleError('Én linje mangler kontonummer.');
  expectConsoleError('Én linje har kontonummer som inneholder semikolon eller linjeskift.');
  await page.goto('/');
  await uploadFiles(page, Fixture.ÅRSSKIFTE);

  const account = getAccount(page, NEW_YEAR);
  const fileName = (yearMonth: string) => `nordnet-sparekonto-${NEW_YEAR}-${yearMonth}.fiken.csv`;
  expect(await getFikenFileNames(account)).toEqual(['2024-12', '2025-01', '2025-02'].map(fileName));

  await account.getByRole('button', { name: 'Generer saldo for mars 2025' }).click();
  await expect(getFikenFile(account, fileName('2025-03'))).toBeVisible();

  const downloadAll = account.getByRole('button', { name: 'Last ned alle i én fil' });
  const dialog = page.getByRole('dialog');
  const expectRefused = async (message: string) => {
    await downloadAll.click();
    await expect(dialog).toContainText(message);
    await dialog.getByRole('button', { name: 'Lukk' }).click();
    await expect(dialog).toBeHidden();
  };

  const depositInput = getFikenFile(account, fileName('2024-12')).locator('tbody input');
  const withdrawalInput = getFikenFile(account, fileName('2025-02')).locator('tbody input');

  await expectRefused('2 linjer mangler kontonummer.');

  // Spaces around the account number are removed, and spaces alone are not an account number.
  await depositInput.pressSequentially(' 11112233334 ');
  await withdrawalInput.fill('   ');
  await expectRefused('Én linje mangler kontonummer.');

  await withdrawalInput.fill('1234;5678');
  await expectRefused('Én linje har kontonummer som inneholder semikolon eller linjeskift.');

  await withdrawalInput.fill('55556677778 ');

  const { fileName: combinedFileName, content } = await download(downloadAll);

  expect(combinedFileName).toBe(fileName('2024-12_2025-03'));
  expect(content).toBe(
    fikenCsv(
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2024-12-10', '11112233334', NEW_YEAR, 'Innskudd fra konto 11112233334', '', '0,00', '0,00', '1000,00', '1000,00', '4000000001'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2024-12-12', NEW_YEAR, NEW_YEAR, 'Bytte, fond A til fond B', '', '1000,00', '0,00', '0,00', '1000,00', '4000000002'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2024-12-31', NEW_YEAR, NEW_YEAR, 'Saldo', '', '1000,00', '0,00', '0,00', '1000,00', 'generert-saldo-2024-12'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-01-31', NEW_YEAR, NEW_YEAR, 'Saldo', '', '1000,00', '0,00', '0,00', '1000,00', 'generert-saldo-2025-01'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-02-28', NEW_YEAR, '55556677778', 'Uttak til konto 55556677778', '', '1000,00', '100,00', '0,00', '900,00', '4000000003'],
      ['2025-02-28', '', NEW_YEAR, 'Kreditrente', '', '900,00', '0,00', '12,50', '912,50', '4000000004'],
      ['2025-03-31', NEW_YEAR, NEW_YEAR, 'Saldo', '', '912,50', '0,00', '0,00', '912,50', 'generert-saldo-2025-03'],
    ),
  );

  // The remembered account numbers give the same content, so nothing has changed since the download.
  await page.reload();
  await uploadFiles(page, Fixture.ÅRSSKIFTE);
  await expect(getAccount(page, NEW_YEAR).locator('section > header span.text-sm')).toHaveText(
    Array.from({ length: 3 }, () => 'Lastet ned 15. jan. 2026 12:00'),
  );
});

test('shows an error if the conversion fails, and recovers when the files change', async ({ page }) => {
  const message = 'Konverteringen feilet';
  expectConsoleError(message);

  // Invalid files are rejected on upload, so break the conversion of the savings account's deposit instead.
  await page.addInitScript((errorMessage) => {
    const getItem = Storage.prototype.getItem;

    Storage.prototype.getItem = function (key) {
      if (key === 'account-2000000001') {
        throw new Error(errorMessage);
      }

      return getItem.call(this, key);
    };
  }, message);

  await page.goto('/');
  await uploadFiles(page, Fixture.AKSJEKONTO_JAN_JUN);
  await expect(getAccount(page, AF)).toBeVisible();

  const error = page.getByText('Noe gikk galt under konverteringen til Fiken-format.');

  await uploadFiles(page, Fixture.SPAREKONTO);
  await expect(error).toBeVisible();
  await expect(page.getByText(message)).toBeVisible();
  await expect(page.getByRole('button', { name: 'sparekonto.csv (4 linjer)' })).toBeVisible();

  // Removing the file that fails brings the other account back.
  await page
    .getByRole('heading')
    .filter({ has: page.getByRole('button', { name: 'sparekonto.csv (4 linjer)' }) })
    .getByRole('button')
    .last()
    .click();
  await expect(error).toBeHidden();
  await expect(getAccount(page, AF)).toBeVisible();

  await uploadFiles(page, Fixture.SPAREKONTO);
  await expect(error).toBeVisible();
  await page.getByRole('button', { name: 'Slett alle' }).last().click();
  await expect(error).toBeHidden();
  await expect(page.getByText('Dra og slipp CSV-filer fra Nordnet hvor som helst.')).toBeVisible();
});

test('keeps spaces in an account number while typing, and trims it afterwards', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, Fixture.SPAREKONTO);

  const deposit = getFikenFile(getAccount(page, SPK), `nordnet-sparekonto-${SPK}-2025-03.fiken.csv`)
    .locator('tbody tr')
    .first();
  const input = deposit.locator('input');

  await input.pressSequentially('1234 5');
  await input.press('Backspace');
  await expect(input).toHaveValue('1234 ');
  await expect(deposit).toContainText('Innskudd fra konto 1234');

  await input.pressSequentially('6 ');
  await expect(input).toHaveValue('1234 6 ');
  await expect(deposit).toContainText('Innskudd fra konto 1234 6');

  await input.blur();
  await expect(input).toHaveValue('1234 6');
});

test('closes each month once when a transaction is booked in a later month', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, Fixture.SENT_BOKFØRT);

  const account = getAccount(page, LATE);
  const fileName = (yearMonth: string) => `nordnet-aksje-_og_fondskonto-${LATE}-${yearMonth}.fiken.csv`;
  expect(await getFikenFileNames(account)).toEqual(['2024-12', '2025-01'].map(fileName));

  const { content } = await download(account.getByRole('button', { name: 'Last ned alle i én fil' }));

  // The dividend belongs to December, but its saldo includes the fee from January. The closing saldo does not.
  expect(content).toBe(
    fikenCsv(
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2024-12-10', '12345678903', LATE, 'Innskudd fra konto 12345678903', '', '0,00', '0,00', '1000,00', '1000,00', '6000000001'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2024-12-30', '', LATE, 'Utbytte fra Equinor (NO0010096985)', 'NO0010096985', '980,00', '0,00', '50,00', '1030,00', '6000000003'],
      ['2024-12-31', LATE, LATE, 'Saldo', '', '1050,00', '0,00', '0,00', '1050,00', 'generert-saldo-2024-12'],
      ['2025-01-02', LATE, '', 'Plattformavgift desember', '', '1000,00', '20,00', '0,00', '980,00', '6000000002'],
      // biome-ignore format: CSV rows are easier to read on one line.
      ['2025-01-15', LATE, LATE, 'Kjøp av Equinor (NO0010096985)', 'NO0010096985', '1030,00', '500,00', '0,00', '530,00', '6000000004'],
      ['2025-01-31', LATE, LATE, 'Saldo', '', '530,00', '0,00', '0,00', '530,00', 'generert-saldo-2025-01'],
    ),
  );
});

test('warns about unexpected saldo after a transaction on the last day of a month', async ({ page }) => {
  expectConsoleError('En eller flere linjer har uventet saldo.');
  await page.goto('/');
  await uploadFiles(page, Fixture.HULL_ETTER_MÅNEDSSLUTT);

  const account = getAccount(page, GAP);
  const january = getFikenFile(account, `nordnet-sparekonto-${GAP}-2025-01.fiken.csv`);
  const dialog = page.getByRole('dialog');

  await january.getByRole('button', { name: 'Uventet saldo' }).click();
  await expect(dialog).toContainText('Har du glemt å laste opp en fil fra Nordnet?');
  await dialog.getByRole('button', { name: 'Lukk' }).click();
  await expect(dialog).toBeHidden();

  await january.getByRole('button', { name: 'Last ned', exact: true }).click();
  await expect(dialog).toContainText('En eller flere linjer har uventet saldo.');
  await dialog.getByRole('button', { name: 'Lukk' }).click();

  const february = getFikenFile(account, `nordnet-sparekonto-${GAP}-2025-02.fiken.csv`);
  await expect(february).toBeVisible();
  await expect(february.getByRole('button', { name: 'Uventet saldo' })).toBeHidden();
});

test('warns about unexpected saldo when a transaction is missing within a month', async ({ page }) => {
  expectConsoleError('En eller flere linjer har uventet saldo.');
  await page.goto('/');
  await uploadEditedFile(page, Fixture.AKSJEKONTO_JAN_JUN, (text) => text.replace(JANUARY_PURCHASE_LINE, ''));

  const account = getAccount(page, AF);
  const january = getFikenFile(account, afFileName('01'));
  const dialog = page.getByRole('dialog');

  // The deposit, one purchase, the fee and the generated saldo. The other purchase is missing.
  await expect(january.locator('tbody tr')).toHaveCount(4);
  await expect(account.getByRole('button', { name: 'Uventet saldo' })).toHaveCount(1);

  await january.getByRole('button', { name: 'Uventet saldo' }).click();
  await expect(dialog).toContainText('Saldo stemmer ikke overens mellom transaksjonene i denne eller senere måneder.');
  await dialog.getByRole('button', { name: 'Lukk' }).click();
  await expect(dialog).toBeHidden();

  await january.getByRole('button', { name: 'Last ned', exact: true }).click();
  await expect(dialog).toContainText('En eller flere linjer har uventet saldo.');
});
