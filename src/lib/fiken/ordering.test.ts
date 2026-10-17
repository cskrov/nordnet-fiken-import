import { describe, expect, it } from 'bun:test';
import { createSignal } from 'solid-js';
import { maxByDate, minByDate } from '@/lib/fiken/ordering';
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
