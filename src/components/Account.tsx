import type { JSX } from '@solidjs/web';
import { type Accessor, createSignal, type VoidComponent } from 'solid-js';
import { removeLocalStorageAccountNumber, setLocalStorageAccountNumber } from '@/lib/fiken/account-number';
import type { FikenLineInnskudd, FikenLineUttak } from '@/lib/fiken/types';

interface AccountProps {
  account: Accessor<string | null>;
  setAccount: (value: string | null) => void;
  line: Accessor<FikenLineInnskudd | FikenLineUttak>;
}

export const Account: VoidComponent<AccountProps> = (props) => {
  // The untrimmed text while typing, so that trimming does not change the input under the cursor.
  const [draft, setDraft] = createSignal<string | null>(() => {
    // The input is reused when the lines change, so do not show the draft for another line.
    props.line();

    return null;
  });

  const onInput: JSX.ChangeEventHandler<HTMLInputElement, Event> = ({ target }) => {
    setDraft(target.value);

    const localAccount = target.value.trim();

    if (localAccount === (props.account() ?? '')) {
      return;
    }

    props.setAccount(localAccount);

    if (localAccount.length === 0) {
      removeLocalStorageAccountNumber(props.line().referanse);
    } else {
      setLocalStorageAccountNumber(props.line().referanse, localAccount);
    }
  };

  return (
    <input
      class={BASE_CLASSES}
      type="text"
      required
      value={draft() ?? props.account() ?? ''}
      onInput={onInput}
      onBlur={() => setDraft(null)}
    />
  );
};

const BASE_CLASSES = `
justify-self-start
w-40
leading-none
text-base
text-text-default
rounded-lg
px-1
py-0.5
border
border-surface-500
bg-surface-700
focus:border-primary-500
invalid:border-error-500
focus:outline-none`;
