import { endOfMonth, isLastDayOfMonth, isSameMonth, parse } from 'date-fns';
import type { CsvFile } from '@/lib/csv';
import { parseMoney } from '@/lib/money';
import { isNordnetType, type NordnetLine, NordnetType } from '@/lib/nordnet/types';
import { pad } from '@/lib/pad-number';

const NORDNET_HEADER_ID = 'Id';
const NORDNET_HEADER_BOKFØRINGSDAG = 'Bokføringsdag';
const NORDNET_HEADER_HANDELSDAG = 'Handelsdag';
const NORDNET_HEADER_OPPGJØRSDAG = 'Oppgjørsdag';
const NORDNET_HEADER_PORTEFØLJE = 'Portefølje';
const NORDNET_HEADER_TRANSAKSJONSTYPE = 'Transaksjonstype';
const NORDNET_HEADER_VERDIPAPIR = 'Verdipapir';
const NORDNET_HEADER_ISIN = 'ISIN';
const NORDNET_HEADER_BELØP = 'Beløp';
const NORDNET_HEADER_SALDO = 'Saldo';
const NORDNET_HEADER_TRANSAKSJONSTEKST = 'Transaksjonstekst';

const NORDNET_HEADERS = [
  NORDNET_HEADER_ID,
  NORDNET_HEADER_BOKFØRINGSDAG,
  NORDNET_HEADER_HANDELSDAG,
  NORDNET_HEADER_OPPGJØRSDAG,
  NORDNET_HEADER_PORTEFØLJE,
  NORDNET_HEADER_TRANSAKSJONSTYPE,
  NORDNET_HEADER_VERDIPAPIR,
  NORDNET_HEADER_ISIN,
  NORDNET_HEADER_BELØP,
  NORDNET_HEADER_SALDO,
  NORDNET_HEADER_TRANSAKSJONSTEKST,
];

export const toNordnetLines = (csvFiles: CsvFile[]): NordnetLine[] => {
  const referenceDate = new Date();

  return csvFiles.flatMap(({ fileName, data }) => {
    const { headers, rows } = data;

    const headerIndexes = NORDNET_HEADERS.map((h) => headers.indexOf(h));

    const missingHeaders = NORDNET_HEADERS.filter((_, index) => headerIndexes[index] === -1);

    if (missingHeaders.length !== 0) {
      throw new Error(`Mangler kolonner i eksport fra Nordnet: ${missingHeaders.join(', ')}`);
    }

    const [
      idIndex,
      bokførtDatoIndex,
      handelsDatoIndex,
      oppgjørsDatoIndex,
      kontoIndex,
      typeIndex,
      verdipapirIndex,
      isinIndex,
      beløpIndex,
      saldoIndex,
      transaksjonstekstekstIndex,
    ] = headerIndexes;

    if (
      idIndex === undefined ||
      bokførtDatoIndex === undefined ||
      handelsDatoIndex === undefined ||
      oppgjørsDatoIndex === undefined ||
      kontoIndex === undefined ||
      typeIndex === undefined ||
      verdipapirIndex === undefined ||
      isinIndex === undefined ||
      beløpIndex === undefined ||
      saldoIndex === undefined ||
      transaksjonstekstekstIndex === undefined
    ) {
      throw new Error('Kolonner mangler i eksport fra Nordnet');
    }

    return rows
      .map<NordnetLine>((row, rowNumber) => {
        const bokførtDato = parse(row[bokførtDatoIndex] ?? '', 'yyyy-MM-dd', referenceDate);
        const handelsDato = parse(row[handelsDatoIndex] ?? '', 'yyyy-MM-dd', referenceDate);
        const oppgjørsDato = parse(row[oppgjørsDatoIndex] ?? '', 'yyyy-MM-dd', referenceDate);
        const year = handelsDato.getFullYear();
        const month = handelsDato.getMonth() + 1;
        const transaksjonstype = row[typeIndex] ?? '';

        return {
          id: row[idIndex] ?? '',
          bokførtDato,
          handelsDato,
          oppgjørsDato,
          portefølje: row[kontoIndex] ?? '',
          transaksjonstype,
          beløp: parseMoney(row[beløpIndex] ?? ''),
          saldo: parseMoney(row[saldoIndex] ?? ''),
          transaksjonstekst: row[transaksjonstekstekstIndex] ?? '',
          verdipapir: row[verdipapirIndex] ?? '',
          ISIN: row[isinIndex] ?? '',
          month,
          year,
          source: { fileName, rowNumber },
          generated: false,
          unexpectedSaldo: false,
          unknownType: !isNordnetType(transaksjonstype),
        };
      })
      .toReversed();
  });
};

const deduplicateNordnetLines = (nordnetLines: NordnetLine[]): NordnetLine[] => {
  const uniqueIds = new Set<string>();
  const uniqueLines: NordnetLine[] = [];

  for (const line of nordnetLines) {
    if (uniqueIds.has(line.id)) {
      continue;
    }

    uniqueIds.add(line.id);
    uniqueLines.push(line);
  }

  return uniqueLines;
};

const sortNordnetLines = (nordnetLines: NordnetLine[]): NordnetLine[] =>
  nordnetLines.toSorted((a, b) => compareNordnetIds(a.id, b.id));

/** Orders Nordnet ids by the order the transactions were booked. */
export const compareNordnetIds = (a: string, b: string): number => a.length - b.length || a.localeCompare(b);

/**
 * Groups the lines by month, and makes sure that each month ends with its closing saldo on the last day.
 *
 * Expects lines sorted by id, which is the order they were booked. A line belongs to the month it was traded, so it can
 * be booked after lines from later months. Dividends, for example, are booked weeks after they are traded.
 */
const generateMissingLines = (nordnetLines: NordnetLine[]): NordnetLine[] => {
  const linesByMonth = Map.groupBy(nordnetLines, toMonthIndex);
  const unexpectedSaldoMonths = getMonthsWithUnexpectedSaldo(nordnetLines);

  const firstMonth = Math.min(...linesByMonth.keys());
  const lastMonth = Math.max(...linesByMonth.keys());

  const result: NordnetLine[] = [];

  for (let monthIndex = firstMonth; monthIndex <= lastMonth; monthIndex++) {
    const lines = closeMonth(monthIndex, linesByMonth.get(monthIndex) ?? [], nordnetLines);

    result.push(...(unexpectedSaldoMonths.has(monthIndex) ? markUnexpectedSaldo(lines) : lines));
  }

  return result;
};

const closeMonth = (monthIndex: number, lines: NordnetLine[], allLines: NordnetLine[]): NordnetLine[] => {
  const lastBookedIndex = allLines.findLastIndex((line) => toMonthIndex(line) <= monthIndex);
  const lastBooked = allLines[lastBookedIndex];
  const endOfThisMonth = toEndOfMonth(monthIndex);

  if (lastBooked === undefined || isSameMonth(endOfThisMonth, new Date())) {
    return lines;
  }

  // The saldo includes every line booked so far, so leave out those that belong to later months.
  const saldo = allLines
    .slice(0, lastBookedIndex)
    .filter((line) => toMonthIndex(line) > monthIndex)
    .reduce((sum, line) => sum - line.beløp, lastBooked.saldo);

  const lastLine = lines.at(-1);

  if (lastLine !== undefined && isLastDayOfMonth(lastLine.handelsDato) && lastLine.saldo === saldo) {
    return lines;
  }

  const month = endOfThisMonth.getMonth() + 1;
  const year = endOfThisMonth.getFullYear();

  return [
    ...lines,
    {
      bokførtDato: endOfThisMonth,
      handelsDato: endOfThisMonth,
      oppgjørsDato: endOfThisMonth,
      portefølje: lastBooked.portefølje,
      beløp: 0n,
      saldo,
      transaksjonstekst: 'Saldo',
      transaksjonstype: NordnetType.SALDO,
      id: `generert-saldo-${year}-${pad(month)}`,
      verdipapir: null,
      ISIN: null,
      month,
      year,
      source: { fileName: null, rowNumber: -1 },
      generated: true,
      unexpectedSaldo: false,
      unknownType: false,
    },
  ];
};

/** Marks the last line of a month, since that line holds the closing saldo. */
const markUnexpectedSaldo = (lines: NordnetLine[]): NordnetLine[] =>
  lines.map((line, index) => (index === lines.length - 1 ? { ...line, unexpectedSaldo: true } : line));

/**
 * Finds the months where transactions may be missing, because the saldo does not add up with the next booked line.
 * A gap between lines in the same month affects that month. A gap between months affects every month up to the latest.
 *
 * A gap also affects earlier months with lines booked after it. Their closing saldo should leave out amounts from later
 * months, but the missing amounts are unknown.
 */
const getMonthsWithUnexpectedSaldo = (nordnetLines: NordnetLine[]): Set<number> => {
  const months = new Set<number>();

  for (const [index, line] of nordnetLines.entries()) {
    const nextLine = nordnetLines[index + 1];

    if (nextLine === undefined || line.saldo === nextLine.saldo - nextLine.beløp) {
      continue;
    }

    const lineMonth = toMonthIndex(line);
    const nextLineMonth = toMonthIndex(nextLine);

    const firstMonth = Math.min(lineMonth, ...nordnetLines.slice(index + 1).map(toMonthIndex));
    const lastMonth = lineMonth === nextLineMonth ? lineMonth : Math.max(lineMonth, nextLineMonth) - 1;

    for (let month = firstMonth; month <= lastMonth; month++) {
      months.add(month);
    }
  }

  return months;
};

/** Counts months from January of year 0, so that months can be compared across years. */
const toMonthIndex = ({ year, month }: NordnetLine): number => year * 12 + month - 1;

const toEndOfMonth = (monthIndex: number): Date => endOfMonth(new Date(Math.floor(monthIndex / 12), monthIndex % 12));

export const fixNordnetLines = (lines: NordnetLine[]): NordnetLine[] =>
  generateMissingLines(sortNordnetLines(deduplicateNordnetLines(lines)));

export const groupNordnetLinesByAccount = (lines: NordnetLine[]): Map<string, NordnetLine[]> => {
  const groups = new Map<string, NordnetLine[]>();

  for (const line of lines) {
    const existing = groups.get(line.portefølje);

    if (existing !== undefined) {
      existing.push(line);
    } else {
      groups.set(line.portefølje, [line]);
    }
  }

  return groups;
};
