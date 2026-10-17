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
