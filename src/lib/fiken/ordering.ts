import type { FikenFileData } from '@/lib/fiken/fiken-files';
import type { FikenLine } from '@/lib/fiken/types';

/**
 * Lines are sorted by Nordnet id, so among lines on the earliest date the first one comes first.
 */
export const minByDate = (lines: FikenLine[]): FikenLine | undefined =>
  lines.reduce<FikenLine | undefined>(
    (min, line) => (min === undefined || line.bokførtDato.getTime() < min.bokførtDato.getTime() ? line : min),
    undefined,
  );

/**
 * Lines are sorted by Nordnet id, so among lines on the latest date the last one holds the final saldo.
 */
export const maxByDate = (lines: FikenLine[]): FikenLine | undefined =>
  lines.reduce<FikenLine | undefined>(
    (max, line) => (max === undefined || line.bokførtDato.getTime() >= max.bokførtDato.getTime() ? line : max),
    undefined,
  );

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
