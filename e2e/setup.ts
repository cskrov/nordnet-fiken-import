import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test as base, type Download, expect, type FileChooser, type Locator, type Page } from '@playwright/test';

export { expect };

const FIXTURES_DIR = join(import.meta.dirname, 'fixtures');

export enum Fixture {
  /** Aksje- og fondskonto 18273645, January to June 2025. No transactions in March. */
  AKSJEKONTO_JAN_JUN = 'aksjekonto-2025-01-06.csv',
  /** Aksje- og fondskonto 18273645, May to August 2025. Overlaps May and June with the other export. */
  AKSJEKONTO_MAI_AUG = 'aksjekonto-2025-05-08.csv',
  /** Sparekonto 29384756, March and April 2025. The deposit has no account number. */
  SPAREKONTO = 'sparekonto.csv',
  /** Account 47586930, with an unknown transaction type and missing February transactions. */
  UKJENT_TYPE_OG_HULL = 'ukjent-type-og-hull.csv',
  /**
   * Account 56473829, December 2024 and February 2025. The deposit and the withdrawal have no account number, one text
   * has a semicolon, and the last day has two transactions.
   */
  ÅRSSKIFTE = 'arsskifte.csv',
  /** A Nordnet export where the amount on line 3 is missing. */
  UGYLDIG_BELØP = 'ugyldig-belop.csv',
  /** Not a Nordnet export. */
  IKKE_NORDNET = 'ikke-nordnet.csv',
  /** Zero bytes. */
  TOM = 'tom.csv',
  /** Account 74859607. A dividend from 30 December 2024 is booked after a fee on 2 January 2025. */
  SENT_BOKFØRT = 'sent-bokfort.csv',
  /** Account 83940516. Transactions are missing between the last day of January and February 2025. */
  HULL_ETTER_MÅNEDSSLUTT = 'hull-etter-manedsslutt.csv',
}

const fixturePath = (fixture: Fixture): string => join(FIXTURES_DIR, fixture);

/** The app compares dates with the current date, so freeze it. */
const NOW = new Date('2026-01-15T12:00:00+01:00');

const FONTS_URL = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

/** Whitespace except line breaks, like the non-breaking spaces between thousands in formatted numbers. */
const SPACES = /[^\S\n]/gu;

interface Options {
  /** Whether the first-visit disclaimer has already been accepted. */
  disclaimerShown: boolean;
}

const EXPECTED_CONSOLE_ERROR = 'expected-console-error';

export const test = base.extend<Options>({
  disclaimerShown: [true, { option: true }],

  page: async ({ page, disclaimerShown }, use, testInfo) => {
    const problems: string[] = [];

    page.on('console', (message) => {
      const type = message.type();
      if (type !== 'error' && type !== 'warning') {
        return;
      }

      const text = message.text();
      const isExpected =
        type === 'error' &&
        testInfo.annotations.some(
          (annotation) =>
            annotation.type === EXPECTED_CONSOLE_ERROR &&
            annotation.description !== undefined &&
            text.startsWith(`Error: ${annotation.description}`),
        );
      if (!isExpected) {
        problems.push(`[${type}] ${text}`);
      }
    });

    page.on('pageerror', (error) => {
      problems.push(`[pageerror] ${error.message}`);
    });

    // Keep the tests offline: no analytics and no web fonts.
    await page.route('**/events.js', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
    await page.route(FONTS_URL, (route) => route.fulfill({ contentType: 'text/css', body: '' }));

    await page.clock.setFixedTime(NOW);

    if (disclaimerShown) {
      await page.addInitScript(() => {
        if (localStorage.getItem('disclaimer-shown') === null) {
          localStorage.setItem('disclaimer-shown', 'v1');
        }
      });
    }

    await use(page);

    expect(problems, 'The page should not log errors or warnings').toEqual([]);
  },
});

/** Allows the page to log an error that starts with `Error: <message>`, like errors shown in the error dialog. */
export const expectConsoleError = (message: string): void => {
  test.info().annotations.push({ type: EXPECTED_CONSOLE_ERROR, description: message });
};

/** Uploads files through the "Last opp" button and the native file chooser. */
export const uploadFiles = async (page: Page, ...fixtures: Fixture[]): Promise<void> => {
  const fileChooser = await openFileChooser(page);
  await fileChooser.setFiles(fixtures.map(fixturePath));
};

/** Uploads a changed copy of a fixture with the same file name, like a corrected or damaged export. */
export const uploadEditedFile = async (page: Page, fixture: Fixture, edit: (text: string) => string): Promise<void> => {
  const text = await readFile(fixturePath(fixture), 'utf16le');
  const fileChooser = await openFileChooser(page);
  await fileChooser.setFiles({
    name: fixture,
    mimeType: 'text/csv',
    buffer: Buffer.from(edit(text), 'utf16le'),
  });
};

const openFileChooser = async (page: Page): Promise<FileChooser> => {
  const fileChooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Last opp' }).click();

  return fileChooserPromise;
};

/** Drops files anywhere on the page, like dragging them from the file manager. */
export const dropFiles = async (page: Page, ...fixtures: Fixture[]): Promise<void> => {
  const files = await Promise.all(
    fixtures.map(async (fixture) => ({
      name: fixture,
      data: (await readFile(fixturePath(fixture))).toString('base64'),
    })),
  );

  const dataTransfer = await page.evaluateHandle((fileData) => {
    const transfer = new DataTransfer();

    for (const { name, data } of fileData) {
      const bytes = Uint8Array.fromBase64(data);
      transfer.items.add(new File([bytes], name, { type: 'text/csv' }));
    }

    return transfer;
  }, files);

  const dropZone = page.locator('[data-label="Slipp her"]');
  await dropZone.dispatchEvent('dragover', { dataTransfer });
  await dropZone.dispatchEvent('drop', { dataTransfer });
};

/** The section for one Nordnet account under the "Fiken" heading. */
export const getAccount = (page: Page, accountNumber: string): Locator =>
  page.locator('section.rounded-xl').filter({ hasText: accountNumber });

/** The section for one monthly Fiken file. */
export const getFikenFile = (account: Locator, fileName: string): Locator =>
  account.locator('section').filter({ has: account.page().getByText(fileName, { exact: true }) });

export const getFikenFileNames = (scope: Locator): Promise<string[]> =>
  scope.locator('section > header > span.font-mono').allTextContents();

/** Reads the Fiken rows of a monthly file, as shown in the table. Inputs are shown as `[value]`. */
export const getTableRows = async (fikenFile: Locator): Promise<string[][]> => {
  const rows = fikenFile.locator('tbody tr');
  const result: string[][] = [];

  for (const row of await rows.all()) {
    const cells = await row.locator('td').all();
    result.push(
      await Promise.all(
        cells.map(async (cell) => {
          const input = cell.locator('input');
          const text =
            (await input.count()) === 0
              ? // Unlike textContent, innerText keeps the line breaks between elements.
                await cell.innerText()
              : `[${await input.inputValue()}]`;
          return text.replaceAll(SPACES, ' ').trim();
        }),
      ),
    );
  }

  return result;
};

/** Clicks a button that downloads a file, and returns the file name and content. */
export const download = async (button: Locator): Promise<{ fileName: string; content: string }> => {
  const downloadPromise = button.page().waitForEvent('download');
  await button.click();
  const file: Download = await downloadPromise;
  const path = await file.path();

  return { fileName: file.suggestedFilename(), content: await readFile(path, 'utf-8') };
};

/** Builds the expected content of a Fiken CSV file. */
export const fikenCsv = (...rows: string[][]): string =>
  [
    'Bokført dato;Fra konto;Til konto;Forklarende tekst;ISIN;Inngående;Ut;Inn;Saldo;Referanse',
    ...rows.map((row) => row.join(';')),
  ].join('\n');
