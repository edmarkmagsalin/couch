import type { ComponentProps } from 'react';
import { cn } from '../lib/cn';

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('glass rounded-2xl p-3 text-card-foreground', className)} {...props} />;
}
