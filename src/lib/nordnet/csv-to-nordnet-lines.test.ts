import { describe, expect, it, setSystemTime } from 'bun:test';
import { endOfMonth } from 'date-fns';
import type { CsvFile } from '@/lib/csv';
import { parseMoney } from '@/lib/money';
import { fixNordnetLines, groupNordnetLinesByAccount, toNordnetLines } from '@/lib/nordnet/csv-to-nordnet-lines';
import type { NordnetLine } from '@/lib/nordnet/types';

const makeNordnetLine = (overrides: Partial<NordnetLine> & Pick<NordnetLine, 'id' | 'portefølje'>): NordnetLine => ({
  bokførtDato: new Date('2024-03-15'),
  handelsDato: new Date('2024-03-15'),
  oppgjørsDato: new Date('2024-03-15'),
  transaksjonstype: 'INNSKUDD',
  beløp: 10000n,
  saldo: 50000n,
  transaksjonstekst: 'Test',
  verdipapir: null,
  ISIN: null,
  month: 3,
  year: 2024,
  source: { fileName: 'test.csv', rowNumber: 0 },
  generated: false,
  unexpectedSaldo: false,
  unknownType: false,
  ...overrides,
});

describe('groupNordnetLinesByAccount', () => {
  it('should group lines by portefølje', () => {
    const lines: NordnetLine[] = [
      makeNordnetLine({ id: '1', portefølje: 'Konto A' }),
      makeNordnetLine({ id: '2', portefølje: 'Konto B' }),
      makeNordnetLine({ id: '3', portefølje: 'Konto A' }),
      makeNordnetLine({ id: '4', portefølje: 'Konto B' }),
      makeNordnetLine({ id: '5', portefølje: 'Konto A' }),
    ];

    const groups = groupNordnetLinesByAccount(lines);

    expect(groups.size).toBe(2);
    expect(groups.get('Konto A')?.length).toBe(3);
    expect(groups.get('Konto B')?.length).toBe(2);
  });

  it('should return a single group when all lines have the same account', () => {
    const lines: NordnetLine[] = [
      makeNordnetLine({ id: '1', portefølje: 'Konto A' }),
      makeNordnetLine({ id: '2', portefølje: 'Konto A' }),
    ];

    const groups = groupNordnetLinesByAccount(lines);

    expect(groups.size).toBe(1);
    expect(groups.get('Konto A')?.length).toBe(2);
  });

  it('should return an empty map for empty input', () => {
    const groups = groupNordnetLinesByAccount([]);

    expect(groups.size).toBe(0);
  });

  it('should preserve line order within each group', () => {
    const lines: NordnetLine[] = [
      makeNordnetLine({ id: '1', portefølje: 'A' }),
      makeNordnetLine({ id: '2', portefølje: 'B' }),
      makeNordnetLine({ id: '3', portefølje: 'A' }),
    ];

    const groups = groupNordnetLinesByAccount(lines);
    const groupA = groups.get('A');

    expect(groupA?.[0]?.id).toBe('1');
    expect(groupA?.[1]?.id).toBe('3');
  });

  it('should preserve account insertion order in map keys', () => {
    const lines: NordnetLine[] = [
      makeNordnetLine({ id: '1', portefølje: 'Zebra' }),
      makeNordnetLine({ id: '2', portefølje: 'Alpha' }),
      makeNordnetLine({ id: '3', portefølje: 'Middle' }),
    ];

    const groups = groupNordnetLinesByAccount(lines);
    const keys = [...groups.keys()];

    expect(keys).toEqual(['Zebra', 'Alpha', 'Middle']);
  });
});

describe('toNordnetLines', () => {
  const makeHeaders = () =>
    'Id\tBokføringsdag\tHandelsdag\tOppgjørsdag\tPortefølje\tTransaksjonstype\tVerdipapir\tISIN\tAntall\tKurs\tRente\tTotale Avgifter\tValuta\tBeløp\tValuta\tKjøpsverdi\tValuta\tResultat\tValuta\tTotalt antall\tSaldo\tVekslingskurs\tTransaksjonstekst';

  const makeRow = (id: string, date: string, account: string, type: string, amount: string, saldo: string) =>
    `${id}\t${date}\t${date}\t${date}\t${account}\t${type}\t\t\t\t\t\t\t\t${amount}\t\t\t\t\t\t\t${saldo}\t\t`;

  it('should parse lines from multiple accounts', () => {
    const headers = makeHeaders();
    const rows = [
      makeRow('101', '2024-03-15', 'Konto A', 'INNSKUDD', '1 000', '5 000'),
      makeRow('102', '2024-03-16', 'Konto B', 'INNSKUDD', '2 000', '8 000'),
    ];

    const csvFiles: CsvFile[] = [
      {
        fileName: 'test.csv',
        data: {
          headers: headers.split('\t'),
          rows: rows.map((r) => r.split('\t')),
        },
      },
    ];

    const lines = toNordnetLines(csvFiles);

    expect(lines.length).toBe(2);

    const accountNames = new Set(lines.map((l) => l.portefølje));
    expect(accountNames.size).toBe(2);
    expect(accountNames.has('Konto A')).toBe(true);
    expect(accountNames.has('Konto B')).toBe(true);
  });

  it('should recognize UTBYTTE as a known transaction type', () => {
    const headers = makeHeaders();
    const rows = [makeRow('201', '2024-05-10', 'Konto A', 'UTBYTTE', '150,25', '3 150,25')];

    const csvFiles: CsvFile[] = [
      {
        fileName: 'test.csv',
        data: {
          headers: headers.split('\t'),
          rows: rows.map((r) => r.split('\t')),
        },
      },
    ];

    const [line] = toNordnetLines(csvFiles);

    expect(line?.transaksjonstype).toBe('UTBYTTE');
    expect(line?.unknownType).toBe(false);
    expect(line?.beløp).toBe(parseMoney('150,25'));
  });

  it('should name the missing columns in the error', () => {
    const headers = makeHeaders()
      .split('\t')
      .filter((h) => h !== 'ISIN' && h !== 'Saldo');

    const csvFiles = [{ fileName: 'test.csv', data: { headers, rows: [] } }];

    expect(() => toNordnetLines(csvFiles)).toThrow('Mangler kolonner i eksport fra Nordnet: ISIN, Saldo');
  });
});

describe('fixNordnetLines per account', () => {
  it('should not cross-contaminate when run on single-account data', () => {
    const allLines: NordnetLine[] = [
      makeNordnetLine({
        id: '1',
        portefølje: 'A',
        bokførtDato: new Date('2024-01-15'),
        month: 1,
        year: 2024,
        saldo: 1000n,
        beløp: 1000n,
      }),
      makeNordnetLine({
        id: '2',
        portefølje: 'A',
        bokførtDato: new Date('2024-03-15'),
        month: 3,
        year: 2024,
        saldo: 2000n,
        beløp: 1000n,
      }),
      makeNordnetLine({
        id: '10',
        portefølje: 'B',
        bokførtDato: new Date('2024-02-10'),
        month: 2,
        year: 2024,
        saldo: 5000n,
        beløp: 5000n,
      }),
    ];

    const groups = groupNordnetLinesByAccount(allLines);
    const fixedA = fixNordnetLines(groups.get('A') ?? []);
    const fixedB = fixNordnetLines(groups.get('B') ?? []);

    // Account A should only contain account A lines
    for (const line of fixedA) {
      expect(line.portefølje).toBe('A');
    }

    // Account B should only contain account B lines
    for (const line of fixedB) {
      expect(line.portefølje).toBe('B');
    }
  });

  it('should deduplicate lines with the same id within an account', () => {
    const lines: NordnetLine[] = [
      makeNordnetLine({ id: '1', portefølje: 'A', bokførtDato: new Date('2024-01-31'), month: 1, year: 2024 }),
      makeNordnetLine({ id: '1', portefølje: 'A', bokførtDato: new Date('2024-01-31'), month: 1, year: 2024 }),
    ];

    const fixed = fixNordnetLines(lines);
    const originalLines = fixed.filter((l) => l.id === '1');

    expect(originalLines.length).toBe(1);
  });

  it('should sort lines by numeric id, not lexicographic', () => {
    const lines: NordnetLine[] = [
      makeNordnetLine({ id: '100', portefølje: 'A', bokførtDato: new Date('2026-01-15'), month: 1, year: 2026 }),
      makeNordnetLine({ id: '9', portefølje: 'A', bokførtDato: new Date('2026-01-15'), month: 1, year: 2026 }),
      makeNordnetLine({ id: '10', portefølje: 'A', bokførtDato: new Date('2026-01-15'), month: 1, year: 2026 }),
    ];

    const fixed = fixNordnetLines(lines);
    const ids = fixed.filter((l) => !l.generated).map((l) => l.id);

    expect(ids).toEqual(['9', '10', '100']);
  });
});

describe('fixNordnetLines month-end saldo lines', () => {
  const makeLineOn = (id: string, year: number, month: number, day: number, saldo: bigint, beløp = 0n): NordnetLine =>
    makeNordnetLine({
      id,
      portefølje: 'A',
      bokførtDato: new Date(year, month - 1, day),
      handelsDato: new Date(year, month - 1, day),
      oppgjørsDato: new Date(year, month - 1, day),
      month,
      year,
      beløp,
      saldo,
    });

  const generatedIds = (lines: NordnetLine[]): string[] => lines.filter((l) => l.generated).map((l) => l.id);

  it('should generate month-end lines across a year boundary', () => {
    const fixed = fixNordnetLines([makeLineOn('1', 2024, 11, 15, 100n), makeLineOn('2', 2025, 2, 28, 100n)]);
    const generated = fixed.filter((l) => l.generated);

    expect(generatedIds(fixed)).toEqual(['generert-saldo-2024-11', 'generert-saldo-2024-12', 'generert-saldo-2025-01']);
    expect(generated.map((l) => [l.year, l.month])).toEqual([
      [2024, 11],
      [2024, 12],
      [2025, 1],
    ]);
    expect(generated.map((l) => l.handelsDato)).toEqual([
      endOfMonth(new Date(2024, 10, 1)),
      endOfMonth(new Date(2024, 11, 1)),
      endOfMonth(new Date(2025, 0, 1)),
    ]);
    expect(generated.every((l) => l.saldo === 100n)).toBe(true);
  });

  it('should generate the December balance when the next line is in January', () => {
    const fixed = fixNordnetLines([makeLineOn('1', 2024, 12, 15, 100n), makeLineOn('2', 2025, 1, 31, 100n)]);

    expect(generatedIds(fixed)).toEqual(['generert-saldo-2024-12']);
  });

  it('should generate twelve lines when the next line is in the same month a year later', () => {
    const fixed = fixNordnetLines([makeLineOn('1', 2024, 1, 15, 100n), makeLineOn('2', 2025, 1, 31, 100n)]);

    expect(generatedIds(fixed)).toEqual([
      'generert-saldo-2024-01',
      'generert-saldo-2024-02',
      'generert-saldo-2024-03',
      'generert-saldo-2024-04',
      'generert-saldo-2024-05',
      'generert-saldo-2024-06',
      'generert-saldo-2024-07',
      'generert-saldo-2024-08',
      'generert-saldo-2024-09',
      'generert-saldo-2024-10',
      'generert-saldo-2024-11',
      'generert-saldo-2024-12',
    ]);
  });

  it('should skip the month of a line on the last day of December', () => {
    const fixed = fixNordnetLines([makeLineOn('1', 2024, 12, 31, 100n), makeLineOn('2', 2025, 2, 28, 100n)]);
    const generated = fixed.filter((l) => l.generated);

    expect(generatedIds(fixed)).toEqual(['generert-saldo-2025-01']);
    expect(generated.map((l) => [l.year, l.month])).toEqual([[2025, 1]]);
  });

  describe('with transactions booked after later months have started', () => {
    // Nordnet ids and saldos follow the booking order, but the lines belong to the month they were traded.
    const lines = [
      makeLineOn('1', 2024, 12, 28, 110n, 10n),
      makeLineOn('2', 2025, 1, 2, 115n, 5n),
      makeLineOn('3', 2024, 12, 30, 135n, 20n),
      makeLineOn('4', 2025, 1, 5, 175n, 40n),
    ];

    it('should close each month once, and keep the lines of each month together', () => {
      expect(fixNordnetLines(lines).map((l) => l.id)).toEqual([
        '1',
        '3',
        'generert-saldo-2024-12',
        '2',
        '4',
        'generert-saldo-2025-01',
      ]);
    });

    it('should leave amounts from later months out of the closing saldo', () => {
      const closing = fixNordnetLines(lines).filter((l) => l.generated);

      // 100 + 10 + 20 in December, then 5 + 40 in January.
      expect(closing.map((l) => l.saldo)).toEqual([130n, 175n]);
      expect(closing.every((l) => !l.unexpectedSaldo)).toBe(true);
    });

    it('should close the latest month when the last line belongs to an earlier month', () => {
      const closing = fixNordnetLines(lines.slice(0, 3)).filter((l) => l.generated);

      expect(closing.map((l) => [l.id, l.saldo])).toEqual([
        ['generert-saldo-2024-12', 130n],
        ['generert-saldo-2025-01', 135n],
      ]);
    });

    it('should close a month ending with a late line on its last day, since that saldo includes later months', () => {
      const fixed = fixNordnetLines([
        makeLineOn('1', 2024, 12, 28, 110n, 10n),
        makeLineOn('2', 2025, 1, 2, 115n, 5n),
        makeLineOn('3', 2024, 12, 31, 135n, 20n),
        makeLineOn('4', 2025, 1, 31, 175n, 40n),
      ]);

      expect(fixed.map((l) => [l.id, l.saldo])).toEqual([
        ['1', 110n],
        ['3', 135n],
        ['generert-saldo-2024-12', 130n],
        ['2', 115n],
        ['4', 175n],
      ]);
    });
  });

  describe('with missing transactions', () => {
    const unexpectedIds = (lines: NordnetLine[]): string[] =>
      fixNordnetLines(lines)
        .filter((l) => l.unexpectedSaldo)
        .map((l) => l.id);

    it('should mark every generated month between the lines', () => {
      expect(unexpectedIds([makeLineOn('1', 2025, 1, 10, 100n), makeLineOn('2', 2025, 3, 31, 70n, -10n)])).toEqual([
        'generert-saldo-2025-01',
        'generert-saldo-2025-02',
      ]);
    });

    it('should mark a line on the last day of the month when no line is generated', () => {
      expect(unexpectedIds([makeLineOn('1', 2025, 1, 31, 100n), makeLineOn('2', 2025, 2, 28, 70n, -10n)])).toEqual([
        '1',
      ]);
    });

    it('should mark both the last line of the month and the generated months after it', () => {
      expect(unexpectedIds([makeLineOn('1', 2025, 1, 31, 100n), makeLineOn('2', 2025, 3, 31, 70n, -10n)])).toEqual([
        '1',
        'generert-saldo-2025-02',
      ]);
    });

    it('should mark the month when transactions are missing between lines in the same month', () => {
      expect(
        unexpectedIds([
          makeLineOn('1', 2025, 1, 5, 100n),
          makeLineOn('2', 2025, 1, 25, 70n, -10n),
          makeLineOn('3', 2025, 2, 28, 60n, -10n),
        ]),
      ).toEqual(['generert-saldo-2025-01']);
    });

    it('should mark the last line of the month when no line is generated after a gap in the same month', () => {
      expect(unexpectedIds([makeLineOn('1', 2025, 1, 5, 100n), makeLineOn('2', 2025, 1, 31, 70n, -10n)])).toEqual([
        '2',
      ]);
    });

    it('should mark the last line of the current month, which is not closed yet', () => {
      setSystemTime(new Date(2025, 0, 20));

      try {
        expect(unexpectedIds([makeLineOn('1', 2025, 1, 5, 100n), makeLineOn('2', 2025, 1, 15, 70n, -10n)])).toEqual([
          '2',
        ]);
      } finally {
        setSystemTime();
      }
    });

    it('should mark earlier months with lines booked after a gap within a later month', () => {
      // 200 is missing between the two fees in January, and would be included in the closing saldo of December.
      const lines = [
        makeLineOn('1', 2024, 11, 10, 1000n, 1000n),
        makeLineOn('2', 2025, 1, 2, 980n, -20n),
        makeLineOn('3', 2025, 1, 6, 1170n, -10n),
        makeLineOn('4', 2024, 12, 30, 1220n, 50n),
        makeLineOn('5', 2025, 2, 10, 1210n, -10n),
      ];

      expect(unexpectedIds(lines)).toEqual(['generert-saldo-2024-12', 'generert-saldo-2025-01']);
    });

    it('should mark earlier months with lines booked after a gap between later months', () => {
      const lines = [
        makeLineOn('1', 2025, 1, 10, 1000n, 1000n),
        makeLineOn('2', 2025, 2, 10, 980n, -20n),
        makeLineOn('3', 2025, 3, 10, 1170n, -10n),
        makeLineOn('4', 2025, 1, 30, 1220n, 50n),
      ];

      expect(unexpectedIds(lines)).toEqual(['generert-saldo-2025-01', 'generert-saldo-2025-02']);
    });

    it('should not mark earlier months when all their lines are booked before the gap', () => {
      const lines = [
        makeLineOn('1', 2024, 12, 10, 1000n, 1000n),
        makeLineOn('2', 2025, 1, 2, 980n, -20n),
        makeLineOn('3', 2024, 12, 30, 1030n, 50n),
        makeLineOn('4', 2025, 1, 10, 1020n, -10n),
        makeLineOn('5', 2025, 1, 20, 1210n, -10n),
      ];

      expect(unexpectedIds(lines)).toEqual(['generert-saldo-2025-01']);
    });

    it('should not mark lines in the same month when the saldo adds up', () => {
      expect(unexpectedIds([makeLineOn('1', 2025, 1, 5, 100n), makeLineOn('2', 2025, 1, 25, 90n, -10n)])).toEqual([]);
    });

    it('should not mark lines when the saldo adds up', () => {
      expect(unexpectedIds([makeLineOn('1', 2025, 1, 31, 100n), makeLineOn('2', 2025, 2, 28, 90n, -10n)])).toEqual([]);
    });
  });
});
