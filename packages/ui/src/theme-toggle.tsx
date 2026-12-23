import { SunMoon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { toggleTheme, type ThemeTarget } from './theme';

type ThemeToggleProps = Omit<ComponentProps<'button'>, 'onClick' | 'children'> & {
  /** Defaults to `<html>`. */
  target?: ThemeTarget;
};

export function ThemeToggle({ target, className = '', ...props }: ThemeToggleProps) {
  return (
    <button
      type="button"
      aria-label="Switch light or dark theme"
      className={`glass inline-flex size-10 cursor-pointer items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-ring ${className}`}
      onClick={() => toggleTheme(
        target ?? document.documentElement,
        matchMedia('(prefers-color-scheme: dark)').matches,
      )}
      {...props}
    >
      <SunMoon aria-hidden="true" className="size-5" />
    </button>
  );
}
