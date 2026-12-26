import { describe, expect, it } from 'bun:test';
import { createSignal } from 'solid-js';
import { fikenLinesToFikenFiles } from '@/lib/fiken/fiken-files';
import { getOpeningSaldo, maxByDate, minByDate, orderFikenFiles } from '@/lib/fiken/ordering';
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

describe('maxByDate', () => {
  it('should pick the line with the latest date', () => {
    const lines = [
      makeFikenLine(new Date(2024, 2, 15), { saldo: 50n }),
      makeFikenLine(new Date(2024, 2, 31), { saldo: 100n }),
      makeFikenLine(new Date(2024, 2, 20), { saldo: 70n }),
    ];

    expect(maxByDate(lines)?.saldo).toBe(100n);
  });

  it('should pick the last of several lines on the latest date', () => {
    const lines = [
      makeFikenLine(new Date(2024, 2, 31), {
        type: NordnetType.KREDITRENTE,
        referanse: '1',
        inngående: 0n,
        inn: 100n,
        saldo: 100n,
      }),
      makeFikenLine(new Date(2024, 2, 31), {
        type: NordnetType.PLATTFORMAVGIFT,
        referanse: '2',
        inngående: 100n,
        ut: 10n,
        saldo: 90n,
      }),
    ];

    expect(maxByDate(lines)?.saldo).toBe(90n);
  });

  it('should return undefined for no lines', () => {
    expect(maxByDate([])).toBeUndefined();
  });
});

describe('minByDate', () => {
  it('should pick the first of several lines on the earliest date', () => {
    const lines = [
      makeFikenLine(new Date(2024, 2, 1), { referanse: '1', inngående: 0n }),
      makeFikenLine(new Date(2024, 2, 1), { referanse: '2', inngående: 100n }),
      makeFikenLine(new Date(2024, 2, 15), { referanse: '3', inngående: 90n }),
    ];

    expect(minByDate(lines)?.referanse).toBe('1');
  });
});

describe('getOpeningSaldo', () => {
  it('should use the first booked line, even when a later one has an earlier date', () => {
    const lines = [
      makeFikenLine(new Date(2024, 11, 30), { referanse: '10', inngående: 980n }),
      makeFikenLine(new Date(2024, 11, 31), { referanse: 'generert-saldo-2024-12', inngående: 1050n, generated: true }),
      makeFikenLine(new Date(2025, 0, 2), { referanse: '9', inngående: 1000n }),
      makeFikenLine(new Date(2025, 0, 15), { referanse: '11', inngående: 1030n }),
    ];

    expect(getOpeningSaldo(lines)).toBe(1000n);
  });

  it('should ignore generated lines', () => {
    const lines = [
      makeFikenLine(new Date(2024, 11, 31), { referanse: '1', inngående: 50n, generated: true }),
      makeFikenLine(new Date(2025, 0, 2), { referanse: '2', inngående: 100n }),
    ];

    expect(getOpeningSaldo(lines)).toBe(100n);
  });

  it('should return undefined for no lines', () => {
    expect(getOpeningSaldo([])).toBeUndefined();
  });
});

describe('orderFikenFiles', () => {
  const converted = fikenLinesToFikenFiles([
    makeFikenLine(new Date(2025, 0, 15), { referanse: '1' }),
    makeFikenLine(new Date(2025, 1, 15), { referanse: '2' }),
    makeFikenLine(new Date(2025, 2, 31), { referanse: '3' }),
  ]);

  it('should put generated previous months first and generated next months last', () => {
    // Previous months are prepended and next months appended to the generated lines.
    const generated = fikenLinesToFikenFiles([
      makeFikenLine(new Date(2024, 11, 31), { generated: true }),
      makeFikenLine(new Date(2025, 3, 30), { generated: true }),
      makeFikenLine(new Date(2025, 4, 31), { generated: true }),
    ]);

    const { previous, next, all } = orderFikenFiles(generated, converted);

    expect(previous.map((f) => f.fileName)).toEqual(['nordnet-a-2024-12.fiken.csv']);
    expect(next.map((f) => f.fileName)).toEqual(['nordnet-a-2025-04.fiken.csv', 'nordnet-a-2025-05.fiken.csv']);
    expect(all.map((f) => f.fileName)).toEqual([
      'nordnet-a-2024-12.fiken.csv',
      'nordnet-a-2025-01.fiken.csv',
      'nordnet-a-2025-02.fiken.csv',
      'nordnet-a-2025-03.fiken.csv',
      'nordnet-a-2025-04.fiken.csv',
      'nordnet-a-2025-05.fiken.csv',
    ]);
  });

  it('should keep the rows of all files in date order', () => {
    const generated = fikenLinesToFikenFiles([makeFikenLine(new Date(2025, 3, 30), { generated: true })]);

    const rows = orderFikenFiles(generated, converted).all.flatMap((f) => f.rows);
    const dates = rows.map((r) => r.bokførtDato.getTime());

    expect(dates).toEqual(dates.toSorted((a, b) => a - b));
  });

  it('should return only converted files when nothing is generated', () => {
    const { previous, next, all } = orderFikenFiles([], converted);

    expect(previous).toEqual([]);
    expect(next).toEqual([]);
    expect(all).toEqual(converted);
  });
});
