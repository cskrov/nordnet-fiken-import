import { describe, expect, it } from 'bun:test';
import { createSignal } from 'solid-js';
import { getCombinedFileName } from '@/lib/download';
import { fikenLinesToFikenFiles } from '@/lib/fiken/fiken-files';
import { orderFikenFiles } from '@/lib/fiken/ordering';
import type { FikenLine } from '@/lib/fiken/types';
import { NordnetType } from '@/lib/nordnet/types';

const makeFikenLine = (bokførtDato: Date, overrides: Partial<FikenLine> = {}): FikenLine => {
  const [fraKonto, setFraKonto] = createSignal<string | null>('A');
  const [tilKonto, setTilKonto] = createSignal<string | null>('A');

  return {
    type: NordnetType.SALDO,
    bokførtDato,
    fraKonto,
    setFraKonto,
    tilKonto,
    setTilKonto,
    nordnetKonto: 'A',
    isin: null,
    forklarendeTekst: () => 'Saldo',
    inngående: 0n,
    ut: 0n,
    inn: 0n,
    saldo: 0n,
    referanse: 'ref',
    month: bokførtDato.getMonth() + 1,
    year: bokførtDato.getFullYear(),
    source: { fileName: 'test.csv', rowNumber: 0 },
    generated: false,
    unexpectedSaldo: false,
    unknownType: false,
    ...overrides,
  };
};

describe('getCombinedFileName', () => {
  it('should return null for no lines', () => {
    expect(getCombinedFileName([])).toBeNull();
  });

  it('should use the month for a single line', () => {
    expect(getCombinedFileName([makeFikenLine(new Date(2024, 2, 15))])).toBe('nordnet-a-2024-03.fiken.csv');
  });

  it('should use the month when all lines are in the same month', () => {
    const lines = [makeFikenLine(new Date(2024, 2, 1)), makeFikenLine(new Date(2024, 2, 31))];

    expect(getCombinedFileName(lines)).toBe('nordnet-a-2024-03.fiken.csv');
  });

  it('should use the month range within a year', () => {
    const lines = [makeFikenLine(new Date(2024, 0, 15)), makeFikenLine(new Date(2024, 2, 31))];

    expect(getCombinedFileName(lines)).toBe('nordnet-a-2024-01-03.fiken.csv');
  });

  it('should use the month range across years', () => {
    const lines = [makeFikenLine(new Date(2024, 10, 15)), makeFikenLine(new Date(2025, 1, 28))];

    expect(getCombinedFileName(lines)).toBe('nordnet-a-2024-11_2025-02.fiken.csv');
  });

  it('should include the alias', () => {
    expect(getCombinedFileName([makeFikenLine(new Date(2024, 2, 15))], 'Sparekonto')).toBe(
      'nordnet-sparekonto-a-2024-03.fiken.csv',
    );
  });

  it('should span from the first converted month to the last generated month', () => {
    const converted = fikenLinesToFikenFiles([
      makeFikenLine(new Date(2025, 0, 15), { referanse: '1' }),
      makeFikenLine(new Date(2025, 1, 15), { referanse: '2' }),
      makeFikenLine(new Date(2025, 2, 31), { referanse: '3' }),
    ]);
    const generated = fikenLinesToFikenFiles([makeFikenLine(new Date(2025, 3, 30), { generated: true })]);

    const rows = orderFikenFiles(generated, converted).all.flatMap((f) => f.rows);

    expect(getCombinedFileName(rows)).toBe('nordnet-a-2025-01-04.fiken.csv');
  });
});
