import { type FlowComponent, Match, Switch, type VoidComponent } from 'solid-js';
import { ModalVariant } from '@/components/Modal/types';
import ErrorIcon from '~icons/mdi/Error';
import HelpIcon from '~icons/mdi/HelpCircle';
import WarningIcon from '~icons/mdi/Warning';

interface HeadingProps {
  variant: ModalVariant;
}

export const ModalHeading: VoidComponent<HeadingProps> = (props) => (
  <Switch>
    <Match when={props.variant === ModalVariant.PRIMARY || props.variant === ModalVariant.SECONDARY}>
      <Heading>
        <HelpIcon /> Info
      </Heading>
    </Match>
    <Match when={props.variant === ModalVariant.WARNING}>
      <Heading>
        <WarningIcon /> Advarsel
      </Heading>
    </Match>
    <Match when={props.variant === ModalVariant.ERROR}>
      <Heading>
        <ErrorIcon /> Feil
      </Heading>
    </Match>
  </Switch>
);

const Heading: FlowComponent = (props) => (
  <h1 {...props} class="absolute left-8 top-8 flex items-center gap-2 text-base" />
);
