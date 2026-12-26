import { format as formatDate, isLastDayOfMonth } from 'date-fns';
import { nb } from 'date-fns/locale/nb';
import { createEffect, createSignal, For, Show, type VoidComponent } from 'solid-js';
import { Button, ButtonSize, ButtonVariant } from '@/components/Button';
import { FikenRow } from '@/components/Fiken/FikenRow';
import { Heading, HeadingSize } from '@/components/Heading';
import { Modal } from '@/components/Modal/Modal';
import { ModalButton } from '@/components/Modal/ModalButton';
import { ModalVariant } from '@/components/Modal/types';
import { Section, SectionVariant } from '@/components/Section';
import { Table } from '@/components/Table';
import { downloadFikenLinesCsv } from '@/lib/download';
import { getDownloadRecord, hashContent, markAsDownloaded, serializeContent } from '@/lib/fiken/download-history';
import { FIKEN_TABLE_HEADERS } from '@/lib/fiken/fiken-csv';
import type { FikenFileData } from '@/lib/fiken/fiken-files';
import { isMonth, MONTHS } from '@/lib/month';
import CheckIcon from '~icons/mdi/Check';
import DeleteIcon from '~icons/mdi/Delete';
import DownloadIcon from '~icons/mdi/Download';
import HelpIcon from '~icons/mdi/HelpCircle';
import UpdateIcon from '~icons/mdi/Update';
import WarningIcon from '~icons/mdi/Warning';

interface FikenSectionProps {
  fikenFile: FikenFileData;
  onRemove?: () => void;
}

export const FikenFile: VoidComponent<FikenSectionProps> = (props) => {
  const [errorMessage, setErrorMessage] = createSignal<string | null>(null);
  const [showErrorModal, setShowErrorModal] = createSignal(false);

  const onCloseError = () => setShowErrorModal(false);

  const hasUnexpectedSaldo = () => props.fikenFile.rows.some((row) => row.unexpectedSaldo);
  const isGenerated = () => props.fikenFile.rows.every((row) => row.generated);
  const unknownTypes = () => [...new Set(props.fikenFile.rows.filter((row) => row.unknownType).map((row) => row.type))];
  const isCurrentMonth = () => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    return props.fikenFile.year === currentYear && props.fikenFile.month === currentMonth && !isLastDayOfMonth(now);
  };

  const [currentHash, setCurrentHash] = createSignal<string | null | undefined>(undefined);

  createEffect(
    () => serializeContent(props.fikenFile),
    (content) => {
      let cancelled = false;

      hashContent(content).then((hash) => {
        if (!cancelled) {
          setCurrentHash(hash);
        }
      });

      return () => {
        cancelled = true;
      };
    },
  );

  const downloadRecord = () => getDownloadRecord(props.fikenFile);

  const hasChanged = () => {
    const record = downloadRecord();
    const hash = currentHash();
    return record !== undefined && hash !== undefined && record.hash !== hash;
  };

  createEffect(
    () => hasUnexpectedSaldo(),
    (unexpectedSaldo) => {
      if (unexpectedSaldo) {
        umami.track('Unexpected saldo', {
          year: props.fikenFile.year,
          month: props.fikenFile.month,
          rows: props.fikenFile.rows.length,
          generated: isGenerated(),
        });
      }
    },
  );

  const onDownloadClick = async () => {
    umami.track('Download single', {
      year: props.fikenFile.year,
      month: props.fikenFile.month,
      rows: props.fikenFile.rows.length,
      generated: isGenerated(),
    });

    try {
      downloadFikenLinesCsv(props.fikenFile.rows, props.fikenFile.fileName);
      await markAsDownloaded(props.fikenFile);
    } catch (error: unknown) {
      if (error instanceof Error) {
        console.error(error);
        setErrorMessage(error.message);
        setShowErrorModal(true);
      }
    }
  };

  return (
    <Section variant={SectionVariant.SURFACE}>
      <header class="flex flex-row items-center justify-between">
        <Heading level={1} size={HeadingSize.XSMALL}>
          {props.fikenFile.year} {isMonth(props.fikenFile.month) ? MONTHS.get(props.fikenFile.month) : 'Ukjent måned'}
        </Heading>

        <span class="font-mono italic text-base ml-4 mr-auto">{props.fikenFile.fileName}</span>

        <div class="flex gap-2">
          <Show when={downloadRecord()}>
            {(record) => {
              const date = () => formatDate(new Date(record().downloadedAt), 'd. MMM yyyy HH:mm', { locale: nb });

              return (
                <span
                  class={`flex items-center gap-x-1 text-sm ${hasChanged() ? 'text-warning-600' : 'text-success-600'}`}
                >
                  {hasChanged() ? <UpdateIcon /> : <CheckIcon />}
                  {hasChanged() ? `Endret siden ${date()}` : `Lastet ned ${date()}`}
                </span>
              );
            }}
          </Show>

          <Show when={isCurrentMonth()}>
            <ModalButton
              buttonText="Inneværende"
              variant={ButtonVariant.WARNING}
              size={ButtonSize.SMALL}
              icon={<WarningIcon />}
            >
              <span>Dette er inneværende måned og er derfor ufullstendig.</span>
              <span>Fiken anbefaler å vente til én uke etter måneden er over.</span>
              <span>Fiken vil ikke kunne avstemme måneden før måneden er over.</span>
            </ModalButton>
          </Show>

          <Show when={props.onRemove !== undefined}>
            <Button
              onClick={() => props.onRemove?.()}
              variant={ButtonVariant.ERROR}
              size={ButtonSize.SMALL}
              icon={<DeleteIcon />}
            >
              Slett
            </Button>
          </Show>
          <Show when={hasUnexpectedSaldo()}>
            <ModalButton
              variant={ButtonVariant.ERROR}
              size={ButtonSize.SMALL}
              icon={<WarningIcon />}
              buttonText="Uventet saldo"
            >
              <span>Saldo stemmer ikke overens mellom transaksjonene i denne eller senere måneder.</span>
              <span>Utgående saldo for denne måneden kan derfor være feil.</span>
              <span>Har du glemt å laste opp en fil fra Nordnet?</span>
            </ModalButton>
          </Show>

          <Show when={unknownTypes().length > 0}>
            <ModalButton
              variant={ButtonVariant.WARNING}
              size={ButtonSize.SMALL}
              icon={<WarningIcon />}
              buttonText={`${unknownTypes().length.toString(10)} ukjent${unknownTypes().length > 1 ? 'e' : ''} type${unknownTypes().length > 1 ? 'r' : ''}`}
            >
              <span>Denne måneden inneholder transaksjoner med ukjent type:</span>
              <span class="inline-flex flex-wrap flex-row gap-1">
                <For each={unknownTypes()}>
                  {(t) => <span class="text-xs bg-warning-700 px-1 py-0.5 rounded-sm font-mono">{t}</span>}
                </For>
              </span>
              <span>Disse kan ikke konverteres korrekt til Fiken-format.</span>
              <span>Kontakt utvikler for å legge til støtte.</span>
            </ModalButton>
          </Show>
          <Show when={isGenerated()}>
            <ModalButton
              buttonText="Generert"
              variant={ButtonVariant.SECONDARY}
              size={ButtonSize.SMALL}
              icon={<HelpIcon />}
            >
              Denne måneden er fylt inn for at Fiken skal kunne avstemme måneden.
            </ModalButton>
          </Show>

          <Button
            onClick={onDownloadClick}
            variant={ButtonVariant.PRIMARY}
            size={ButtonSize.SMALL}
            icon={<DownloadIcon />}
          >
            Last ned
          </Button>

          <Modal isOpen={showErrorModal} onClose={onCloseError} variant={ModalVariant.ERROR}>
            <span>{errorMessage()}</span>
          </Modal>
        </div>
      </header>

      <Table headers={FIKEN_TABLE_HEADERS} showLineNumbers rowCount={props.fikenFile.rows.length}>
        <For each={props.fikenFile.rows} keyed={false}>
          {(line, lineNumber) => <FikenRow line={line} lineNumber={lineNumber} />}
        </For>
      </Table>
    </Section>
  );
};
