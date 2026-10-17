import { createSignal, For, Show, type VoidComponent } from 'solid-js';
import { AppFooter } from '@/components/AppFooter';
import { Button, ButtonVariant } from '@/components/Button';
import { DropZone } from '@/components/DropZone';
import { AccountSections } from '@/components/Fiken/AccountSections';
import { ConversionErrorBoundary } from '@/components/Fiken/ConversionErrorBoundary';
import { Header } from '@/components/Header';
import { Heading, HeadingSize } from '@/components/Heading';
import { Modal } from '@/components/Modal/Modal';
import { ModalVariant } from '@/components/Modal/types';
import { NordnetSection } from '@/components/Nordnet/NordnetSection';
import { Row } from '@/components/Row';
import { UploadButton } from '@/components/UploadButton';
import type { CsvFile, ParsedCsvFile } from '@/lib/csv';
import { type RejectedFile, validateNordnetFiles } from '@/lib/nordnet/validate-nordnet-files';
import DeleteAllIcon from '~icons/mdi/delete-sweep';

export const App: VoidComponent = () => {
  const [csvFileList, setCsvFileList] = createSignal<CsvFile[]>([]);
  const [rejectedFileList, setRejectedFileList] = createSignal<RejectedFile[]>([]);

  const removeFile = (fileName: string) =>
    setCsvFileList((files) => files.filter((file) => file.fileName !== fileName));

  const addFiles = (files: ParsedCsvFile[]) => {
    const { validFiles, rejectedFiles } = validateNordnetFiles(files);

    setRejectedFileList(rejectedFiles);

    if (rejectedFiles.length !== 0) {
      umami.track('Files rejected', {
        rejectedFileCount: rejectedFiles.length,
        reasons: rejectedFiles.map(({ reason }) => reason).join(' | '),
      });
    }

    if (validFiles.length !== 0) {
      addValidFiles(validFiles);
    }
  };

  const addValidFiles = (files: CsvFile[]) => {
    const previousFileList = csvFileList();
    const newFileList = [...previousFileList.filter((e) => !files.some((n) => n.fileName === e.fileName)), ...files];

    umami.track('Files added', {
      addedFileCount: files.length,
      adddedRowCount: files.reduce((acc, file) => acc + file.data.rows.length, 0),
      newFileCount: newFileList.length,
      newRowCount: newFileList.reduce((acc, file) => acc + file.data.rows.length, 0),
      previousFileCount: previousFileList.length,
      previousRowCount: previousFileList.reduce((acc, file) => acc + file.data.rows.length, 0),
      filesPerUpload: files.length,
    });

    setCsvFileList(newFileList);
  };

  const clearFiles = () => setCsvFileList([]);

  const hasFiles = () => csvFileList().length !== 0;

  return (
    <DropZone onFiles={addFiles}>
      <Header class="pt-4 px-4" spacing>
        <Heading level={1} size={HeadingSize.LARGE} centered>
          Nordnet til Fiken
        </Heading>

        <p class="italic text-center">Konverter CSV eksportert fra Nordnet til et format Fiken forstår.</p>
      </Header>

      <main class="flex flex-col gap-y-8 grow px-4 pb-16">
        <section>
          <Heading level={1} size={HeadingSize.SMALL} spacing>
            Nordnet
          </Heading>

          <Row class="mb-4">
            <UploadButton onFiles={addFiles} />

            <Show when={hasFiles()}>
              <Button variant={ButtonVariant.ERROR} icon={<DeleteAllIcon />} onClick={clearFiles}>
                Slett alle
              </Button>
            </Show>
          </Row>

          <Show when={!hasFiles()}>
            <p class="italic">Dra og slipp CSV-filer fra Nordnet hvor som helst.</p>
          </Show>

          <Show when={hasFiles()}>
            <div class="flex flex-col gap-y-4">
              <For each={csvFileList()}>
                {({ fileName, data }) => (
                  <NordnetSection fileName={fileName} data={data} onDelete={() => removeFile(fileName)} />
                )}
              </For>
            </div>
          </Show>
        </section>

        <ConversionErrorBoundary onClearFiles={clearFiles}>
          <AccountSections csvFiles={csvFileList} />
        </ConversionErrorBoundary>
      </main>

      <Modal
        isOpen={() => rejectedFileList().length !== 0}
        onClose={() => setRejectedFileList([])}
        variant={ModalVariant.ERROR}
      >
        <span>
          {rejectedFileList().length === 1 ? 'Denne filen ble ikke lagt til:' : 'Disse filene ble ikke lagt til:'}
        </span>
        <ul class="flex flex-col gap-y-2">
          <For each={rejectedFileList()}>
            {({ fileName, reason }) => (
              <li class="flex flex-col">
                <span class="font-mono">{fileName}</span>
                <span>{reason}</span>
              </li>
            )}
          </For>
        </ul>
        <span>Eksporter transaksjonene fra Nordnet på nytt og last opp filen uten endringer.</span>
      </Modal>

      <AppFooter />
    </DropZone>
  );
};
