export type CsvRow = string[];

type CsvData = CsvRow[];

export interface Csv {
  headers: string[];
  rows: CsvData;
}

export interface ParsedCsv extends Csv {
  /** The one-based line number in the file of each row. */
  lineNumbers: number[];
}

export interface CsvFile {
  fileName: string;
  data: Csv;
}

export interface ParsedCsvFile extends CsvFile {
  data: ParsedCsv;
}

const decoder = new TextDecoder('utf-16');

export const parseCsvFiles = async (files: Iterable<File>): Promise<ParsedCsvFile[]> => {
  const result: ParsedCsvFile[] = [];

  for (const file of files) {
    result.push({ fileName: file.name, data: parseCsv(decoder.decode(await file.arrayBuffer())) });
  }

  return result;
};

/**
 * Parses tab-separated text into headers and rows. Handles both LF and CRLF line endings, and skips blank lines.
 *
 * @returns The parsed CSV. It has no headers if the text contains no lines.
 */
export const parseCsv = (text: string): ParsedCsv => {
  const [headerLine, ...lines] = text
    .split('\n')
    .map((line, index) => ({ content: stripCarriageReturn(line), lineNumber: index + 1 }))
    .filter(({ content }) => content.length !== 0);

  return {
    headers: headerLine === undefined ? [] : headerLine.content.split('\t'),
    rows: lines.map(({ content }) => content.split('\t')),
    lineNumbers: lines.map(({ lineNumber }) => lineNumber),
  };
};

const stripCarriageReturn = (line: string): string => (line.endsWith('\r') ? line.slice(0, -1) : line);
