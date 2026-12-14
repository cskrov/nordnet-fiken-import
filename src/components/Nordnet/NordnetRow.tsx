import { type Accessor, For, type VoidComponent } from 'solid-js';

interface Props {
  line: Accessor<string[]>;
  lineNumber: number;
}

export const NordnetRow: VoidComponent<Props> = (props) => (
  <tr class="odd:bg-table-odd-row even:bg-table-even-row hover:bg-table-hover-row">
    <td class="p-2 whitespace-nowrap">{props.lineNumber + 1}</td>
    <For each={props.line()} keyed={false}>
      {(cell) => <td class="p-2 whitespace-nowrap">{cell()}</td>}
    </For>
  </tr>
);
