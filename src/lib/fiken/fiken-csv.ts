import { format } from 'date-fns';
import type { Csv, CsvRow } from '@/lib/csv';
import type { FikenLine } from '@/lib/fiken/types';
import { formatMoney } from '@/lib/money';
import { NordnetType } from '@/lib/nordnet/types';

const FIKEN_CSV_HEADERS = [
  'Bokført dato',
  'Fra konto',
  'Til konto',
  'Forklarende tekst',
  'ISIN',
  'Inngående',
  'Ut',
  'Inn',
  'Saldo',
  'Referanse',
];

export const FIKEN_TABLE_HEADERS = [...FIKEN_CSV_HEADERS, 'Fra fil (linje)'];

export const toFikenCsv = (fikenLines: FikenLine[]): Csv => {
  if (fikenLines.length === 0) {
    throw new Error('Ingen linjer å laste ned.');
  }

  if (fikenLines.some((line) => line.unexpectedSaldo)) {
    throw new Error('En eller flere linjer har uventet saldo.');
  }

  const unknownTypeLines = fikenLines.filter((line) => line.unknownType);

  if (unknownTypeLines.length === 1) {
    throw new Error(`Én linje har ukjent transaksjonstype: «${unknownTypeLines[0]?.type}».`);
  }

  if (unknownTypeLines.length > 1) {
    const uniqueTypes = [...new Set(unknownTypeLines.map((l) => l.type))];
    throw new Error(
      `${unknownTypeLines.length.toString(10)} linjer har ukjent transaksjonstype: ${uniqueTypes.map((t) => `«${t}»`).join(', ')}.`,
    );
  }

  const userAccountNumbers = fikenLines.filter(lineRequiresAccountNumber).map(getUserAccountNumber);
  const missingAccountNumberCount = userAccountNumbers.filter(isNullOrEmpty).length;

  if (missingAccountNumberCount === 1) {
    throw new Error('Én linje mangler kontonummer.');
  }

  if (missingAccountNumberCount > 1) {
    throw new Error(`${missingAccountNumberCount} linjer mangler kontonummer.`);
  }

  const rows = fikenLines.map<CsvRow>(
    ({ bokførtDato, fraKonto, tilKonto, forklarendeTekst, isin, inngående, ut, inn, saldo, referanse }) => [
      format(bokførtDato, 'yyyy-MM-dd'),
      fraKonto() ?? '',
      tilKonto() ?? '',
      forklarendeTekst(),
      isin ?? '',
      formatMoney(inngående),
      formatMoney(ut),
      formatMoney(inn),
      formatMoney(saldo),
      referanse,
    ],
  );

  if (rows.some((row) => row.length !== FIKEN_CSV_HEADERS.length)) {
    throw new Error('Unexpected technical error: One or more rows have different length than headers.');
  }

  return { headers: FIKEN_CSV_HEADERS, rows };
};

export const serializeFikenCsv = (csv: Csv): string =>
  [csv.headers.join(';'), ...csv.rows.map((row) => row.join(';'))].join('\n');

const lineRequiresAccountNumber = (line: FikenLine): boolean =>
  line.type === NordnetType.INNSKUDD || line.type === NordnetType.UTTAK;

/**
 * The account the user supplies: where a deposit comes from, or where a withdrawal goes.
 * The other side is the Nordnet portfolio.
 */
const getUserAccountNumber = (line: FikenLine): string | null =>
  line.type === NordnetType.UTTAK ? line.tilKonto() : line.fraKonto();

const isNullOrEmpty = (s: string | null): boolean => s === null || s.length === 0;
