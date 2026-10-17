import { isValid } from 'date-fns';
import type { CsvFile, CsvRow, ParsedCsvFile } from '@/lib/csv';
import { toNordnetLines } from '@/lib/nordnet/csv-to-nordnet-lines';

export interface RejectedFile {
  readonly fileName: string;
  readonly reason: string;
}

interface ValidatedFiles {
  readonly validFiles: CsvFile[];
  readonly rejectedFiles: RejectedFile[];
}

/**
 * Splits files into those that can be converted to Nordnet lines and those that cannot,
 * so that a bad file never enters state and breaks the conversion of every other file.
 */
export const validateNordnetFiles = (csvFiles: ParsedCsvFile[]): ValidatedFiles => {
  const validFiles: CsvFile[] = [];
  const rejectedFiles: RejectedFile[] = [];

  for (const csvFile of csvFiles) {
    const reason = validateNordnetFile(csvFile);

    if (reason === null) {
      validFiles.push(csvFile);
    } else {
      rejectedFiles.push({ fileName: csvFile.fileName, reason });
    }
  }

  return { validFiles, rejectedFiles };
};

/**
 * @returns A Norwegian description of why the file cannot be converted, or `null` if it can.
 */
export const validateNordnetFile = ({ fileName, data }: ParsedCsvFile): string | null => {
  const { headers, rows, lineNumbers } = data;

  if (headers.length === 0) {
    return 'Filen er tom.';
  }

  try {
    toNordnetLines([{ fileName, data: { headers, rows: [] } }]);
  } catch (error) {
    return error instanceof Error ? `${NOT_NORDNET_EXPORT} ${error.message}` : NOT_NORDNET_EXPORT;
  }

  const invalidLineNumber = lineNumbers.find((_, index) => !isValidRow(fileName, headers, rows[index] ?? []));

  return invalidLineNumber === undefined ? null : `Ugyldig verdi på linje ${invalidLineNumber.toString(10)}.`;
};

const NOT_NORDNET_EXPORT = 'Filen ser ikke ut til å være en transaksjonseksport fra Nordnet.';

const isValidRow = (fileName: string, headers: string[], row: CsvRow): boolean => {
  try {
    return toNordnetLines([{ fileName, data: { headers, rows: [row] } }]).every(
      // Lines are deduplicated by id, so lines without one would be lost.
      (line) => line.id.trim().length !== 0 && isValid(line.bokførtDato) && isValid(line.handelsDato),
    );
  } catch {
    return false;
  }
};
