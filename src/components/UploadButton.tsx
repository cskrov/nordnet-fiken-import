import { onSettled, type VoidComponent } from 'solid-js';
import { Button, ButtonVariant } from '@/components/Button';
import { type ParsedCsvFile, parseCsvFiles } from '@/lib/csv';
import UploadMultipleIcon from '~icons/mdi/upload-multiple';

interface Props {
  onFiles: (files: ParsedCsvFile[]) => void;
}

export const UploadButton: VoidComponent<Props> = (props) => {
  const inputElement = document.createElement('input');
  inputElement.type = 'file';
  inputElement.accept = '.csv';
  inputElement.multiple = true;

  const onChangeHandler = async (): Promise<void> => {
    const { files } = inputElement;

    if (files !== null) {
      try {
        const csvFiles = await parseCsvFiles(files);
        umami.track('Files uploaded', { fileCount: csvFiles.length });
        props.onFiles(csvFiles);
      } catch (error) {
        umami.track('File parse error', { source: 'upload', error: String(error) });
      }

      // The browser only fires the change event when the selection changes, so clear it to allow the same file again.
      inputElement.value = '';
    }
  };

  onSettled(() => {
    inputElement.addEventListener('change', onChangeHandler);

    return () => {
      inputElement.removeEventListener('change', onChangeHandler);
    };
  });

  return (
    <Button onClick={() => inputElement.click()} variant={ButtonVariant.SECONDARY} icon={<UploadMultipleIcon />}>
      Last opp
    </Button>
  );
};
