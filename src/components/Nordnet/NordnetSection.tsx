import type { JSX } from '@solidjs/web';
import { createSignal, type FlowComponent, For, omit, Show, type VoidComponent } from 'solid-js';
import { twMerge } from 'tailwind-merge';
import { Heading, HeadingSize } from '@/components/Heading';
import { NordnetRow } from '@/components/Nordnet/NordnetRow';
import { Section, SectionVariant } from '@/components/Section';
import { Table } from '@/components/Table';
import type { Csv } from '@/lib/csv';
import DeleteIcon from '~icons/mdi/Delete';
import ExpandLessIcon from '~icons/mdi/ExpandLess';
import ExpandMore from '~icons/mdi/ExpandMore';
import CsvIcon from '~icons/mdi/FileCsv';

interface Props {
  fileName: string;
  data: Csv;
  onDelete: () => void;
}

export const NordnetSection: VoidComponent<Props> = (props) => {
  const [isOpen, setIsOpen] = createSignal(false);

  return (
    <Section variant={props.data.rows.length === 0 ? SectionVariant.INACTIVE : SectionVariant.SURFACE}>
      <Heading level={1} size={HeadingSize.XSMALL} class="font-normal">
        <HeadingButton class="grow" onClick={() => setIsOpen((o) => !o)}>
          {isOpen() ? <ExpandLessIcon /> : <ExpandMore />}
          <CsvIcon />
          <span>
            {props.fileName} ({props.data.rows.length} linjer)
          </span>
        </HeadingButton>
        <HeadingButton class="text-red-500" onClick={props.onDelete}>
          <DeleteIcon />
        </HeadingButton>
      </Heading>
      <Show when={isOpen()}>
        <Show when={props.data.rows.length !== 0} fallback={<NoTransactions />}>
          <Table headers={props.data.headers} rowCount={props.data.rows.length} showLineNumbers>
            <For each={props.data.rows} keyed={false}>
              {(line, index) => <NordnetRow line={line} lineNumber={index} />}
            </For>
          </Table>
        </Show>
      </Show>
    </Section>
  );
};

const NoTransactions: VoidComponent = () => (
  <p>
    <em>Ingen transaksjoner</em>
  </p>
);

interface HeadingButtonProps extends Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'classList'> {
  class?: string;
}

const HeadingButton: FlowComponent<HeadingButtonProps> = (props) => {
  const rest = omit(props, 'children', 'class', 'type');

  return (
    <button
      {...rest}
      type={props.type === undefined ? 'button' : props.type}
      class={twMerge('flex items-center justify-start gap-x-1 cursor-pointer', props.class)}
    >
      {props.children}
    </button>
  );
};
