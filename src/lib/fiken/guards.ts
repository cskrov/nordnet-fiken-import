import type { FikenLine, FikenLineInnskudd, FikenLineUttak } from '@/lib/fiken/types';
import { NordnetType } from '@/lib/nordnet/types';

const isInnskuddLine = (line: FikenLine): line is FikenLineInnskudd => line.type === NordnetType.INNSKUDD;
export const asInnskuddLine = (line: FikenLine): FikenLineInnskudd | undefined =>
  isInnskuddLine(line) ? line : undefined;

const isUttakLine = (line: FikenLine): line is FikenLineUttak => line.type === NordnetType.UTTAK;
export const asUttakLine = (line: FikenLine): FikenLineUttak | undefined => (isUttakLine(line) ? line : undefined);
