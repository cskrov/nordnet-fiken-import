import { addMonths, endOfMonth, format, isBefore, startOfMonth, subMonths } from 'date-fns';
import { nb } from 'date-fns/locale/nb';
import { type Accessor, createEffect, createMemo, createSignal, For, Show, type VoidComponent } from 'solid-js';
import { Button, ButtonVariant } from '@/components/Button';
import { FikenDownloadButtons } from '@/components/Fiken/FikenDownloadButtons';
import { FikenFile } from '@/components/Fiken/FikenFile';
import { fikenLinesToFikenFiles, nordnetLinesToFikenLines } from '@/lib/fiken/fiken-files';
import type { FikenLine } from '@/lib/fiken/types';
import { fixNordnetLines } from '@/lib/nordnet/csv-to-nordnet-lines';
import type { NordnetLine } from '@/lib/nordnet/types';
import { NordnetType } from '@/lib/nordnet/types';
import { pad } from '@/lib/pad-number';
import CreationIcon from '~icons/mdi/creation';

const minByDate = (lines: FikenLine[]): FikenLine | undefined =>
  lines.reduce<FikenLine | undefined>(
    (min, line) => (min === undefined || line.bokførtDato.getTime() < min.bokførtDato.getTime() ? line : min),
    undefined,
  );

const maxByDate = (lines: FikenLine[]): FikenLine | undefined =>
  lines.reduce<FikenLine | undefined>(
    (max, line) => (max === undefined || line.bokførtDato.getTime() > max.bokførtDato.getTime() ? line : max),
    undefined,
  );

interface FikenFilesProps {
  nordnetLines: Accessor<NordnetLine[]>;
  accountAlias?: string | null;
}

export const FikenSection: VoidComponent<FikenFilesProps> = (props) => {
  const convertedFikenLines = createMemo(() => nordnetLinesToFikenLines(fixNordnetLines(props.nordnetLines())));
  const [generatedFikenLines, setGeneratedFikenLines] = createSignal<FikenLine[]>([]);

  const firstLine: Accessor<FikenLine | undefined> = () =>
    minByDate([...generatedFikenLines(), ...convertedFikenLines()]);

  const prependGeneratedFikenLine = (newLine: FikenLine) => setGeneratedFikenLines((lines) => [newLine, ...lines]);
  const appendGeneratedFikenLine = (newLine: FikenLine) => setGeneratedFikenLines((lines) => [...lines, newLine]);

  const removeGeneratedFikenLines = (lines: FikenLine[]) =>
    setGeneratedFikenLines((generated) => generated.filter((l) => !lines.includes(l)));

  // If there are no converted lines, remove all generated lines.
  createEffect(
    () => convertedFikenLines().length === 0,
    (isEmpty) => {
      if (isEmpty) {
        setGeneratedFikenLines([]);
      }
    },
  );

  return (
    <Show when={firstLine()}>
      {(_firstLine) => (
        <WithFirstLine
          firstLine={_firstLine}
          convertedFikenLines={convertedFikenLines}
          generatedFikenLines={generatedFikenLines}
          prependGeneratedFikenLine={prependGeneratedFikenLine}
          appendGeneratedFikenLine={appendGeneratedFikenLine}
          removeGeneratedFikenLines={removeGeneratedFikenLines}
          accountAlias={props.accountAlias}
        />
      )}
    </Show>
  );
};

interface FikenSectionWithFirstLineProps {
  convertedFikenLines: Accessor<FikenLine[]>;
  generatedFikenLines: Accessor<FikenLine[]>;
  firstLine: Accessor<FikenLine>;
  prependGeneratedFikenLine: (line: FikenLine) => void;
  appendGeneratedFikenLine: (line: FikenLine) => void;
  removeGeneratedFikenLines: (lines: FikenLine[]) => void;
  accountAlias?: string | null;
}

const WithFirstLine: VoidComponent<FikenSectionWithFirstLineProps> = (props) => {
  const lastLine: Accessor<FikenLine> = createMemo(
    () => maxByDate([...props.generatedFikenLines(), ...props.convertedFikenLines()]) ?? props.firstLine(),
  );

  const previousDate = createMemo(() => endOfMonth(subMonths(props.firstLine().bokførtDato, 1)));
  const nextDate = createMemo(() => endOfMonth(addMonths(lastLine().bokførtDato, 1)));
  const canGenerateNextMonth = createMemo(() => isBefore(nextDate(), startOfMonth(new Date())));

  const generatePreviousMonth = () => {
    const month = previousDate().getMonth() + 1;
    const year = previousDate().getFullYear();

    umami.track('Generate previous month', { month, year });

    const { nordnetKonto, inngående } = props.firstLine();

    const [konto, setKonto] = createSignal<string>(nordnetKonto);

    props.prependGeneratedFikenLine({
      type: NordnetType.SALDO,
      fraKonto: konto,
      setFraKonto: setKonto,
      tilKonto: konto,
      setTilKonto: setKonto,
      nordnetKonto,
      referanse: `generert-saldo-${year}-${pad(month)}`,
      bokførtDato: previousDate(),
      forklarendeTekst: () => 'Saldo',
      generated: true,
      inn: 0n,
      ut: 0n,
      inngående,
      saldo: inngående,
      month,
      year,
      source: { fileName: null, rowNumber: -1 },
      isin: null,
      unexpectedSaldo: false,
      unknownType: false,
    });
  };

  const generateNextMonth = () => {
    const month = nextDate().getMonth() + 1;
    const year = nextDate().getFullYear();

    umami.track('Generate next month', { month, year });

    const { nordnetKonto, saldo } = lastLine();

    const [konto, setKonto] = createSignal<string>(nordnetKonto);

    props.appendGeneratedFikenLine({
      type: NordnetType.SALDO,
      fraKonto: konto,
      setFraKonto: setKonto,
      tilKonto: konto,
      setTilKonto: setKonto,
      nordnetKonto,
      referanse: `generert-saldo-${year}-${pad(month)}`,
      bokførtDato: nextDate(),
      forklarendeTekst: () => 'Saldo',
      generated: true,
      inn: 0n,
      ut: 0n,
      inngående: saldo,
      saldo,
      month,
      year,
      source: { fileName: null, rowNumber: -1 },
      isin: null,
      unexpectedSaldo: false,
      unknownType: false,
    });
  };

  const generatedFikenFiles = createMemo(() => fikenLinesToFikenFiles(props.generatedFikenLines(), props.accountAlias));
  const convertedFikenFiles = createMemo(() => fikenLinesToFikenFiles(props.convertedFikenLines(), props.accountAlias));

  const firstConvertedFile = () => convertedFikenFiles().at(0);

  const generatedPreviousFikenFiles = createMemo(() => {
    const first = firstConvertedFile();
    if (first === undefined) {
      return [];
    }
    return generatedFikenFiles().filter((f) => f.year < first.year || (f.year === first.year && f.month < first.month));
  });

  const generatedNextFikenFiles = createMemo(() => {
    const first = firstConvertedFile();
    if (first === undefined) {
      return [];
    }
    return generatedFikenFiles().filter(
      (f) => f.year > first.year || (f.year === first.year && f.month >= first.month),
    );
  });

  return (
    <Show when={convertedFikenFiles().length !== 0}>
      <Button onClick={generatePreviousMonth} variant={ButtonVariant.SECONDARY} icon={<CreationIcon />} spacing>
        Generer saldo for {format(previousDate(), 'MMMM yyyy', { locale: nb })}
      </Button>

      <Show when={convertedFikenFiles().length !== 0 || props.generatedFikenLines().length !== 0}>
        <div class="flex flex-col gap-y-4">
          <For each={generatedPreviousFikenFiles()}>
            {(fikenFile, index) => (
              <FikenFile
                fikenFile={fikenFile}
                // Only allow removing the first generated file, to prevent accidental holes.
                onRemove={index() === 0 ? () => props.removeGeneratedFikenLines(fikenFile.rows) : undefined}
              />
            )}
          </For>

          <For each={convertedFikenFiles()}>{(fikenFile) => <FikenFile fikenFile={fikenFile} />}</For>

          <For each={generatedNextFikenFiles()}>
            {(fikenFile, index) => (
              <FikenFile
                fikenFile={fikenFile}
                // Only allow removing the last generated file, to prevent accidental holes.
                onRemove={
                  index() === generatedNextFikenFiles().length - 1
                    ? () => props.removeGeneratedFikenLines(fikenFile.rows)
                    : undefined
                }
              />
            )}
          </For>
        </div>

        <Show when={canGenerateNextMonth()}>
          <div class="mt-4">
            <Button onClick={generateNextMonth} variant={ButtonVariant.SECONDARY} icon={<CreationIcon />}>
              Generer saldo for {format(nextDate(), 'MMMM yyyy', { locale: nb })}
            </Button>
          </div>
        </Show>
      </Show>

      <FikenDownloadButtons
        fikenFiles={() => [...generatedFikenFiles(), ...convertedFikenFiles()]}
        accountAlias={props.accountAlias}
      />
    </Show>
  );
};
