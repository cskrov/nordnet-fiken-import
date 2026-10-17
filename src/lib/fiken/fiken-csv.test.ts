import { describe, expect, it } from 'bun:test';
import { createSignal } from 'solid-js';
import { serializeFikenCsv, toFikenCsv } from '@/lib/fiken/fiken-csv';
import type { FikenLine } from '@/lib/fiken/types';
import { NordnetType } from '@/lib/nordnet/types';

const PORTEFØLJE = '12345678';
const BANK_ACCOUNT = '98765432101';
const LINE_BREAK = /\r\n|\r|\n/u;

interface FikenLineOptions {
  readonly type: NordnetType;
  readonly fraKonto: string | null;
  readonly tilKonto: string | null;
  readonly forklarendeTekst?: string;
  readonly referanse?: string;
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
    forklarendeTekst: () => options.forklarendeTekst ?? 'Test',
    inngående: 0n,
    ut: 0n,
    inn: 0n,
    saldo: 0n,
    referanse: options.referanse ?? '1',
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

  it('should reject account numbers containing semicolons or line breaks', () => {
    expect(() => toFikenCsv([deposit('1234;5678')])).toThrow(
      'Én linje har kontonummer som inneholder semikolon eller linjeskift.',
    );
    expect(() => toFikenCsv([withdrawal('1234\n5678'), deposit('1234\r5678')])).toThrow(
      '2 linjer har kontonummer som inneholder semikolon eller linjeskift.',
    );
  });
});

describe('serializeFikenCsv', () => {
  it('should separate fields with semicolons and rows with line breaks', () => {
    const csv = { headers: ['a', 'b'], rows: [['1', '2']] };

    expect(serializeFikenCsv(csv)).toBe('a;b\n1;2');
  });

  it('should keep every row at ten columns when text contains semicolons or line breaks', () => {
    const line = makeFikenLine({
      type: NordnetType.BYTTE_INNLEGG_VP,
      fraKonto: PORTEFØLJE,
      tilKonto: PORTEFØLJE,
      forklarendeTekst: 'Bytte; fond A\r\ntil fond B\nfra Nordnet\r',
      referanse: '1;2',
    });

    const serialized = serializeFikenCsv(toFikenCsv([line]));
    const lines = serialized.split(LINE_BREAK);

    expect(lines.length).toBe(2);
    expect(lines.map((l) => l.split(';').length)).toEqual([10, 10]);
    expect(lines[1]).toContain(';Bytte, fond A til fond B fra Nordnet ;');
    expect(lines[1]).toEndWith(';1,2');
  });
});
