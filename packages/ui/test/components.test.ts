import { describe, expect, it } from 'vitest';
import { buttonVariants } from '../src/components/button';
import { cn } from '../src/lib/cn';

describe('base components', () => {
  it('lets a later class win', () => {
    expect(cn('h-10 px-3', false, 'px-6')).toBe('h-10 px-6');
  });

  it('keeps buttons at 16px text and 40px height by default', () => {
    expect(buttonVariants()).toContain('text-base');
    expect(buttonVariants()).toContain('h-10');
  });
});
