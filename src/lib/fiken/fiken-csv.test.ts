import { describe, expect, it } from 'bun:test';
import { createSignal } from 'solid-js';
import { toFikenCsv } from '@/lib/fiken/fiken-csv';
import type { FikenLine } from '@/lib/fiken/types';
import { NordnetType } from '@/lib/nordnet/types';

const PORTEFØLJE = '12345678';
const BANK_ACCOUNT = '98765432101';

interface FikenLineOptions {
  readonly type: NordnetType;
  readonly fraKonto: string | null;
  readonly tilKonto: string | null;
}

const makeFikenLine = (options: FikenLineOptions): FikenLine => {
  const [fraKonto, setFraKonto] = createSignal<string | null>(options.fraKonto);
  const [tilKonto, setTilKonto] = createSignal<string | null>(options.tilKonto);

  return {
    type: options.type,
    bokførtDato: new Date(2024, 2, 15),
    fraKonto,
    setFraKonto,
    tilKonto,
    setTilKonto,
    nordnetKonto: PORTEFØLJE,
    isin: null,
    forklarendeTekst: () => 'Test',
    inngående: 0n,
    ut: 0n,
    inn: 0n,
    saldo: 0n,
    referanse: '1',
    month: 3,
    year: 2024,
    source: { fileName: 'test.csv', rowNumber: 0 },
    generated: false,
    unexpectedSaldo: false,
    unknownType: false,
  };
};

const deposit = (fraKonto: string | null): FikenLine =>
  makeFikenLine({ type: NordnetType.INNSKUDD, fraKonto, tilKonto: PORTEFØLJE });

const withdrawal = (tilKonto: string | null): FikenLine =>
  makeFikenLine({ type: NordnetType.UTTAK, fraKonto: PORTEFØLJE, tilKonto });

describe('toFikenCsv account numbers', () => {
  it('should require the source account of a deposit', () => {
    expect(() => toFikenCsv([deposit(null)])).toThrow('Én linje mangler kontonummer.');
    expect(() => toFikenCsv([deposit('')])).toThrow('Én linje mangler kontonummer.');
  });

  it('should require the target account of a withdrawal', () => {
    expect(() => toFikenCsv([withdrawal(null)])).toThrow('Én linje mangler kontonummer.');
    expect(() => toFikenCsv([withdrawal('')])).toThrow('Én linje mangler kontonummer.');
  });

  it('should count every line missing an account number', () => {
    expect(() => toFikenCsv([deposit(null), withdrawal(null)])).toThrow('2 linjer mangler kontonummer.');
  });

  it('should export the user-supplied account on the right side', () => {
    const { rows } = toFikenCsv([deposit(BANK_ACCOUNT), withdrawal(BANK_ACCOUNT)]);

    expect(rows.map(([, fra, til]) => [fra, til])).toEqual([
      [BANK_ACCOUNT, PORTEFØLJE],
      [PORTEFØLJE, BANK_ACCOUNT],
    ]);
  });

  it('should not require an account number for other lines', () => {
    const line = makeFikenLine({ type: NordnetType.PLATTFORMAVGIFT, fraKonto: PORTEFØLJE, tilKonto: null });

    expect(() => toFikenCsv([line])).not.toThrow();
  });
});
