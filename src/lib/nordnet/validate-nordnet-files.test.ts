import { describe, expect, it } from 'bun:test';
import { type ParsedCsvFile, parseCsv } from '@/lib/csv';
import { validateNordnetFile, validateNordnetFiles } from '@/lib/nordnet/validate-nordnet-files';

const HEADERS =
  'Id\tBokføringsdag\tHandelsdag\tOppgjørsdag\tPortefølje\tTransaksjonstype\tVerdipapir\tISIN\tAntall\tKurs\tRente\tTotale Avgifter\tValuta\tBeløp\tValuta\tKjøpsverdi\tValuta\tResultat\tValuta\tTotalt antall\tSaldo\tVekslingskurs\tTransaksjonstekst';

const NOT_NORDNET_EXPORT = 'Filen ser ikke ut til å være en transaksjonseksport fra Nordnet.';
const MISSING_COLUMNS = 'Mangler kolonner i eksport fra Nordnet:';

const NON_BREAKING_SPACE = String.fromCodePoint(0xa0);

const makeRow = (id: string, date: string, amount: string, saldo: string) =>
  `${id}\t${date}\t${date}\t${date}\tKonto A\tINNSKUDD\t\t\t\t\t\t\t\t${amount}\t\t\t\t\t\t\t${saldo}\t\t`;

const makeCsvFile = (fileName: string, rows: string[], headers = HEADERS): ParsedCsvFile => ({
  fileName,
  data: parseCsv([headers, ...rows].join('\n')),
});

describe('validateNordnetFile', () => {
  it('should accept a valid Nordnet export', () => {
    const csvFile = makeCsvFile('nordnet.csv', [
      makeRow('2', '2024-03-16', '-500,50', '4 499,50'),
      makeRow('1', '2024-03-15', '1 000', '5 000'),
    ]);

    expect(validateNordnetFile(csvFile)).toBeNull();
  });

  it('should accept a Nordnet export without transactions', () => {
    expect(validateNordnetFile(makeCsvFile('nordnet.csv', []))).toBeNull();
  });

  it('should reject a file without Nordnet columns', () => {
    const csvFile = makeCsvFile('fiken.csv', ['2024-03-15\t1000'], 'Bokført dato\tInn');

    const reason = validateNordnetFile(csvFile);

    expect(reason).toStartWith(NOT_NORDNET_EXPORT);
    expect(reason).toContain(MISSING_COLUMNS);
  });

  it('should reject a file with an empty amount and report the line number', () => {
    const csvFile = makeCsvFile('nordnet.csv', [
      makeRow('2', '2024-03-16', '-500', '4 500'),
      makeRow('1', '2024-03-15', '', '5 000'),
    ]);

    expect(validateNordnetFile(csvFile)).toBe('Ugyldig verdi på linje 3.');
  });

  it('should reject a file with a non-breaking space in an amount', () => {
    const csvFile = makeCsvFile('nordnet.csv', [
      makeRow('1', '2024-03-15', `1${NON_BREAKING_SPACE}000`, `5${NON_BREAKING_SPACE}000`),
    ]);

    expect(validateNordnetFile(csvFile)).toBe('Ugyldig verdi på linje 2.');
  });

  it('should reject a file with an invalid date', () => {
    const csvFile = makeCsvFile('nordnet.csv', [makeRow('1', '15.03.2024', '1 000', '5 000')]);

    expect(validateNordnetFile(csvFile)).toBe('Ugyldig verdi på linje 2.');
  });

  it('should reject a file with a missing id, since lines are deduplicated by id', () => {
    const csvFile = makeCsvFile('nordnet.csv', [
      makeRow('2', '2024-03-16', '-500', '4 500'),
      makeRow('', '2024-03-15', '1 000', '5 000'),
    ]);

    expect(validateNordnetFile(csvFile)).toBe('Ugyldig verdi på linje 3.');
  });

  it('should count blank lines when reporting the line number', () => {
    const text = [HEADERS, '', makeRow('2', '2024-03-16', '-500', '4 500'), makeRow('1', '2024-03-15', '', '5 000')];

    expect(validateNordnetFile({ fileName: 'nordnet.csv', data: parseCsv(text.join('\r\n')) })).toBe(
      'Ugyldig verdi på linje 4.',
    );
  });

  it('should reject an empty file', () => {
    expect(validateNordnetFile({ fileName: 'tom.csv', data: parseCsv('') })).toBe('Filen er tom.');
  });
});

describe('validateNordnetFiles', () => {
  it('should keep valid files and reject invalid files from the same upload', () => {
    const validA = makeCsvFile('a.csv', [makeRow('1', '2024-03-15', '1 000', '5 000')]);
    const invalid = makeCsvFile('invalid.csv', ['foo\tbar'], 'Foo\tBar');
    const validB = makeCsvFile('b.csv', [makeRow('2', '2024-04-15', '1 000', '6 000')]);

    const { validFiles, rejectedFiles } = validateNordnetFiles([validA, invalid, validB]);

    expect(validFiles).toEqual([validA, validB]);
    expect(rejectedFiles).toHaveLength(1);
    expect(rejectedFiles[0]?.fileName).toBe('invalid.csv');
    expect(rejectedFiles[0]?.reason).toStartWith(NOT_NORDNET_EXPORT);
  });

  it('should return no files for no input', () => {
    expect(validateNordnetFiles([])).toEqual({ validFiles: [], rejectedFiles: [] });
  });
});
