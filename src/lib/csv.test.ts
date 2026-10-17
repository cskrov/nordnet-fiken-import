import { describe, expect, it } from 'bun:test';
import { parseCsv, parseCsvFiles } from '@/lib/csv';

describe('parseCsv', () => {
  it('should split LF-separated text into headers and rows', () => {
    expect(parseCsv('Id\tSaldo\n1\t100\n2\t200\n')).toEqual({
      headers: ['Id', 'Saldo'],
      rows: [
        ['1', '100'],
        ['2', '200'],
      ],
      lineNumbers: [2, 3],
    });
  });

  it('should strip carriage returns from CRLF-separated text', () => {
    expect(parseCsv('Id\tTransaksjonstekst\r\n1\tInnskudd\r\n')).toEqual({
      headers: ['Id', 'Transaksjonstekst'],
      rows: [['1', 'Innskudd']],
      lineNumbers: [2],
    });
  });

  it('should skip empty lines', () => {
    expect(parseCsv('Id\r\n\r\n1\n\n2\r\n')).toEqual({ headers: ['Id'], rows: [['1'], ['2']], lineNumbers: [3, 5] });
  });

  it('should keep empty cells', () => {
    expect(parseCsv('Id\tISIN\tSaldo\r\n1\t\t\r\n')).toEqual({
      headers: ['Id', 'ISIN', 'Saldo'],
      rows: [['1', '', '']],
      lineNumbers: [2],
    });
  });

  it('should keep the line number of each row', () => {
    expect(parseCsv('Id\n1\n2\n').lineNumbers).toEqual([2, 3]);
    expect(parseCsv('\r\nId\r\n\r\n1\r\n\r\n\r\n2\r\n').lineNumbers).toEqual([4, 7]);
  });

  it('should return no headers for empty text', () => {
    expect(parseCsv('')).toEqual({ headers: [], rows: [], lineNumbers: [] });
    expect(parseCsv('\r\n\n')).toEqual({ headers: [], rows: [], lineNumbers: [] });
  });
});

describe('parseCsvFiles', () => {
  it('should decode UTF-16 files', async () => {
    const files = [makeUtf16File('a.csv', 'Id\tSaldo\r\n1\t100\r\n')];

    expect(await parseCsvFiles(files)).toEqual([
      { fileName: 'a.csv', data: { headers: ['Id', 'Saldo'], rows: [['1', '100']], lineNumbers: [2] } },
    ]);
  });

  it('should include empty files, so that they can be rejected', async () => {
    const files = [
      makeUtf16File('empty-1.csv', ''),
      makeUtf16File('a.csv', 'Id\n1\n'),
      makeUtf16File('empty-2.csv', '\r\n'),
      makeUtf16File('b.csv', 'Id\n2\n'),
    ];

    const result = await parseCsvFiles(files);

    expect(result.map(({ fileName, data }) => [fileName, data.headers.length])).toEqual([
      ['empty-1.csv', 0],
      ['a.csv', 1],
      ['empty-2.csv', 0],
      ['b.csv', 1],
    ]);
  });
});

const BYTE_ORDER_MARK = String.fromCodePoint(0xfeff);

const makeUtf16File = (fileName: string, text: string): File =>
  new File([Buffer.from(`${BYTE_ORDER_MARK}${text}`, 'utf16le')], fileName);
