import { createEffect, Errored, type FlowComponent, type VoidComponent } from 'solid-js';
import { Button, ButtonVariant } from '@/components/Button';
import { Heading, HeadingSize } from '@/components/Heading';
import { Row } from '@/components/Row';
import DeleteAllIcon from '~icons/mdi/delete-sweep';

interface Props {
  onClearFiles: () => void;
}

/**
 * Safety net for errors thrown while converting the files, so that the rest of the app keeps working.
 * Recovers by itself when the files change, for example after the user removes the file that caused the error.
 */
export const ConversionErrorBoundary: FlowComponent<Props> = (props) => (
  <Errored fallback={(error) => <ConversionError error={error()} onClearFiles={props.onClearFiles} />}>
    {props.children}
  </Errored>
);

interface ConversionErrorProps extends Props {
  error: unknown;
}

const ConversionError: VoidComponent<ConversionErrorProps> = (props) => {
  createEffect(
    () => props.error,
    (error) => {
      console.error(error);
      umami.track('Conversion error', { error: String(error) });
    },
  );

  return (
    <section class="flex flex-col gap-y-4">
      <Heading level={1} size={HeadingSize.SMALL}>
        Fiken
      </Heading>

      <div class="flex flex-col gap-y-4 p-4 rounded-lg border border-error-500 bg-surface-800">
        <p>Noe gikk galt under konverteringen til Fiken-format.</p>
        <p class="font-mono text-sm">{props.error instanceof Error ? props.error.message : String(props.error)}</p>
        <p>Fjern filen som skaper problemer, eller slett alle filene og prøv igjen.</p>

        <Row>
          <Button variant={ButtonVariant.ERROR} icon={<DeleteAllIcon />} onClick={() => props.onClearFiles()}>
            Slett alle
          </Button>
        </Row>
      </div>
    </section>
  );
};
