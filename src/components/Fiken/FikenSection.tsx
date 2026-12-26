import { addMonths, endOfMonth, format, isBefore, startOfMonth, subMonths } from 'date-fns';
import { nb } from 'date-fns/locale/nb';
import { type Accessor, createMemo, createSignal, For, Show, type VoidComponent } from 'solid-js';
import { Button, ButtonVariant } from '@/components/Button';
import { FikenDownloadButtons } from '@/components/Fiken/FikenDownloadButtons';
import { FikenFile } from '@/components/Fiken/FikenFile';
import { fikenLinesToFikenFiles, nordnetLinesToFikenLines } from '@/lib/fiken/fiken-files';
import { getOpeningSaldo, maxByDate, minByDate, orderFikenFiles } from '@/lib/fiken/ordering';
import type { FikenLine } from '@/lib/fiken/types';
import { fixNordnetLines } from '@/lib/nordnet/csv-to-nordnet-lines';
import type { NordnetLine } from '@/lib/nordnet/types';
import { NordnetType } from '@/lib/nordnet/types';
import { pad } from '@/lib/pad-number';
import CreationIcon from '~icons/mdi/creation';

interface FikenFilesProps {
  nordnetLines: Accessor<NordnetLine[]>;
  accountAlias?: string | null;
}

export const FikenSection: VoidComponent<FikenFilesProps> = (props) => {
  const convertedFikenLines = createMemo(() => nordnetLinesToFikenLines(fixNordnetLines(props.nordnetLines())));

  // The lines of every account are rebuilt whenever any file is added or removed, so compare the content that the
  // generated lines build on. A corrected export can have the same references with other dates or amounts.
  const convertedContent = createMemo(() =>
    convertedFikenLines()
      .map(({ referanse, bokførtDato, inngående, saldo }) =>
        [referanse, bokførtDato.getTime(), inngående, saldo].join('\t'),
      )
      .join('\n'),
  );

  // Generated lines build on the converted lines, so start over when the converted lines change.
  const [generatedFikenLines, setGeneratedFikenLines] = createSignal<FikenLine[]>(() => {
    convertedContent();

    return [];
  });

  const firstLine: Accessor<FikenLine | undefined> = () =>
    minByDate([...generatedFikenLines(), ...convertedFikenLines()]);

  const prependGeneratedFikenLine = (newLine: FikenLine) => setGeneratedFikenLines((lines) => [newLine, ...lines]);
  const appendGeneratedFikenLine = (newLine: FikenLine) => setGeneratedFikenLines((lines) => [...lines, newLine]);

  const removeGeneratedFikenLines = (lines: FikenLine[]) =>
    setGeneratedFikenLines((generated) => generated.filter((l) => !lines.includes(l)));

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

    const { nordnetKonto } = props.firstLine();
    const saldo = getOpeningSaldo(props.convertedFikenLines()) ?? props.firstLine().inngående;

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

  const orderedFikenFiles = createMemo(() => orderFikenFiles(generatedFikenFiles(), convertedFikenFiles()));
  const generatedPreviousFikenFiles = () => orderedFikenFiles().previous;
  const generatedNextFikenFiles = () => orderedFikenFiles().next;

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

      <FikenDownloadButtons fikenFiles={() => orderedFikenFiles().all} accountAlias={props.accountAlias} />
    </Show>
  );
};
