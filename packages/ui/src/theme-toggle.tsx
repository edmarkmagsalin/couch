import { SunMoon } from 'lucide-react';
import { Button, type ButtonProps } from './components/button';
import { toggleTheme, type ThemeStorage, type ThemeTarget } from './theme';

type ThemeToggleProps = Omit<ButtonProps, 'onClick' | 'children' | 'variant' | 'size'> & {
  /** Defaults to `<html>`. */
  target?: ThemeTarget;
  /** Where the choice is saved. Defaults to `localStorage`. */
  storage?: ThemeStorage;
};

export function ThemeToggle({ target, storage, ...props }: ThemeToggleProps) {
  return (
    <Button
      variant="glass"
      size="icon"
      aria-label="Switch light or dark theme"
      onClick={() => toggleTheme(
        target ?? document.documentElement,
        matchMedia('(prefers-color-scheme: dark)').matches,
        storage,
      )}
      {...props}
    >
      <SunMoon aria-hidden="true" />
    </Button>
  );
}
