import type { ComponentProps } from 'react';
import { cn } from '../lib/cn';

// `text-base` is 16px: anything smaller makes iOS zoom on focus.
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'glass h-10 w-full min-w-0 rounded-lg px-3 text-base placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}
