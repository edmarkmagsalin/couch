import type { ComponentProps } from 'react';
import { cn } from '../lib/cn';

/** A native range input, so touch, keyboard and screen readers work as usual. */
export function Slider({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <input
      type="range"
      className={cn('h-10 w-full cursor-pointer accent-primary disabled:cursor-default disabled:opacity-50', className)}
      {...props}
    />
  );
}
