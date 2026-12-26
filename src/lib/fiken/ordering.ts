import type { FikenFileData } from '@/lib/fiken/fiken-files';
import type { FikenLine } from '@/lib/fiken/types';
import { compareNordnetIds } from '@/lib/nordnet/csv-to-nordnet-lines';

/**
 * Lines are grouped by month and sorted by Nordnet id within each month, so among lines on the earliest date the first
 * booked one comes first.
 */
export const minByDate = (lines: FikenLine[]): FikenLine | undefined =>
  lines.reduce<FikenLine | undefined>(
    (min, line) => (min === undefined || line.bokførtDato.getTime() < min.bokførtDato.getTime() ? line : min),
    undefined,
  );

/**
 * Lines are grouped by month and sorted by Nordnet id within each month, so among lines on the latest date the last one
 * holds the final saldo.
 */
export const maxByDate = (lines: FikenLine[]): FikenLine | undefined =>
  lines.reduce<FikenLine | undefined>(
    (max, line) => (max === undefined || line.bokførtDato.getTime() >= max.bokførtDato.getTime() ? line : max),
    undefined,
  );

/**
 * Finds the saldo before all the lines. Nordnet's saldo follows the order transactions were booked, so it is the saldo
 * before the first booked line, which is not always the line with the earliest date.
 */
export const getOpeningSaldo = (lines: FikenLine[]): bigint | undefined =>
  lines
    .filter(({ generated }) => !generated)
    .reduce<FikenLine | undefined>(
      (first, line) => (first === undefined || compareNordnetIds(line.referanse, first.referanse) < 0 ? line : first),
      undefined,
    )?.inngående;

interface OrderedFikenFiles {
  readonly previous: FikenFileData[];
  readonly next: FikenFileData[];
  /** Generated previous months, converted months, then generated next months. */
  readonly all: FikenFileData[];
}

export const orderFikenFiles = (generated: FikenFileData[], converted: FikenFileData[]): OrderedFikenFiles => {
  const first = converted.at(0);

  if (first === undefined) {
    return { previous: [], next: [], all: converted };
  }

  const previous = generated.filter((f) => isBeforeMonthOf(f, first));
  const next = generated.filter((f) => !isBeforeMonthOf(f, first));

  return { previous, next, all: [...previous, ...converted, ...next] };
};

const isBeforeMonthOf = (file: FikenFileData, reference: FikenFileData): boolean =>
  file.year < reference.year || (file.year === reference.year && file.month < reference.month);
