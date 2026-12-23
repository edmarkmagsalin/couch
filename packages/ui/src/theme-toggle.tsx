import { SunMoon } from 'lucide-react';
import { Button, type ButtonProps } from './components/button';
import { toggleTheme, type ThemeTarget } from './theme';

type ThemeToggleProps = Omit<ButtonProps, 'onClick' | 'children' | 'variant' | 'size'> & {
  /** Defaults to `<html>`. */
  target?: ThemeTarget;
};

export function ThemeToggle({ target, ...props }: ThemeToggleProps) {
  return (
    <Button
      variant="glass"
      size="icon"
      aria-label="Switch light or dark theme"
      onClick={() => toggleTheme(
        target ?? document.documentElement,
        matchMedia('(prefers-color-scheme: dark)').matches,
      )}
      {...props}
    >
      <SunMoon aria-hidden="true" />
    </Button>
  );
}
