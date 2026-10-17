import type { JSX } from '@solidjs/web';
import { type Accessor, createEffect, type FlowComponent, merge } from 'solid-js';
import { ModalFooter } from '@/components/Modal/ModalFooter';
import { ModalHeading } from '@/components/Modal/ModalHeading';
import { ModalVariant } from '@/components/Modal/types';

interface Props {
  isOpen: Accessor<boolean>;
  onClose?: () => void;
  variant?: ModalVariant;
  footerContent?: JSX.Element;
}

export const Modal: FlowComponent<Props> = (rawProps) => {
  const props = merge({ variant: ModalVariant.PRIMARY }, rawProps);

  let dialogRef: HTMLDialogElement;

  createEffect(
    () => props.isOpen(),
    (isOpen) => {
      if (isOpen) {
        dialogRef.showModal();
      } else {
        dialogRef.close();
      }
    },
  );

  const closeModal = () => {
    dialogRef.close();
    props.onClose?.();
  };

  // Escape closes the dialog natively. When closed by closeModal, onClose has already been called.
  const onDialogClose = () => {
    if (props.isOpen()) {
      props.onClose?.();
    }
  };

  // Only close when both the press and the release happen on the backdrop, so selecting text does not close the modal.
  let pressedOnBackdrop = false;

  const onMouseDown = (event: MouseEvent) => {
    pressedOnBackdrop = isOnBackdrop(dialogRef, event);
  };

  const onClick = (event: MouseEvent) => {
    if (pressedOnBackdrop && isOnBackdrop(dialogRef, event)) {
      closeModal();
    }
  };

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape is handled natively by the dialog.
    <dialog
      class={`absolute m-auto rounded-lg border-1 ${BORDER_COLOR[props.variant]} bg-surface-900 not-italic text-base text-text-default overflow-x-hidden overflow-y-auto max-w-[90%] w-fit min-w-3xl backdrop:backdrop-blur-xs`}
      ref={(ref) => {
        dialogRef = ref;
      }}
      onMouseDown={onMouseDown}
      onClick={onClick}
      onClose={onDialogClose}
    >
      <section class="flex flex-col gap-4 px-4 pt-20 pb-4">
        <ModalHeading variant={props.variant} />
        {props.children}
      </section>
      <ModalFooter closeModal={closeModal}>{props.footerContent}</ModalFooter>
    </dialog>
  );
};

const isOnBackdrop = (dialog: HTMLDialogElement, event: MouseEvent): boolean => {
  if (event.target !== dialog) {
    return false;
  }

  const { left, right, top, bottom } = dialog.getBoundingClientRect();

  return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
};

const BORDER_COLOR: Record<ModalVariant, string> = {
  [ModalVariant.PRIMARY]: 'border-primary-500',
  [ModalVariant.SECONDARY]: 'border-secondary-500',
  [ModalVariant.WARNING]: 'border-warning-500',
  [ModalVariant.ERROR]: 'border-error-500',
};
