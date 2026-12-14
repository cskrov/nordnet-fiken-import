import { Dynamic, type JSX } from '@solidjs/web';
import { type FlowComponent, merge } from 'solid-js';
import { twMerge } from 'tailwind-merge';

export enum HeadingSize {
  XSMALL = -1,
  SMALL = 0,
  MEDIUM = 1,
  LARGE = 2,
}

type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

interface Props {
  level: HeadingLevel;
  size: HeadingSize;
  spacing?: boolean;
  centered?: boolean;
  class?: string;
  children: JSX.Element;
}

const BASE_CLASSES = 'flex flex-row items-center gap-x-1 font-bold';

export const Heading: FlowComponent<Props> = (rawProps) => {
  const props = merge({ size: HeadingSize.MEDIUM, spacing: false, centered: false }, rawProps);

  const headingClasses = () =>
    twMerge(
      `${BASE_CLASSES} ${props.centered ? 'justify-center' : 'justify-start'} ${FONT_SIZE[props.size]} ${props.spacing ? 'mb-4' : ''}`,
      props.class,
    );

  return (
    <Dynamic component={HEADING_TAG[props.level]} class={headingClasses()}>
      {props.children}
    </Dynamic>
  );
};

const HEADING_TAG: Record<HeadingLevel, 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'> = {
  1: 'h1',
  2: 'h2',
  3: 'h3',
  4: 'h4',
  5: 'h5',
  6: 'h6',
};

const FONT_SIZE: Record<HeadingSize, string> = {
  [HeadingSize.XSMALL]: 'text-base',
  [HeadingSize.SMALL]: 'text-2xl',
  [HeadingSize.MEDIUM]: 'text-3xl',
  [HeadingSize.LARGE]: 'text-4xl',
};
