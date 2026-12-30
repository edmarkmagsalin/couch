import { Button, Slider, type Theme, type ThemeTarget } from '@couch/ui';
import { Settings as SettingsIcon } from 'lucide-react';
import { useState } from 'react';
import { MIN_OPACITY } from './size';

const THEMES: { label: string; value: Theme | null }[] = [
  { label: 'System', value: null }, { label: 'Light', value: 'light' }, { label: 'Dark', value: 'dark' },
];

interface SettingsProps {
  host: ThemeTarget;
  setTheme: (theme: Theme | null) => void;
  opacity: number;
  onOpacity: (opacity: number) => void;
  showTab: boolean;
  onShowTab: (showTab: boolean) => void;
  flying: boolean;
  onFlying: (flying: boolean) => void;
}

/** Only mounted while open, so it reads the theme as it is now. */
function Menu({ host, setTheme, opacity, onOpacity, showTab, onShowTab, flying, onFlying }: SettingsProps) {
  const [theme, setChosen] = useState(host.dataset.theme ?? null);
  // Gone in a page left open after the extension was reloaded or removed.
  const version = chrome.runtime?.id ? chrome.runtime.getManifest().version : '';

  return (
    <div
      tabIndex={-1} aria-label="Settings"
      className="absolute top-full right-2 z-20 mt-1 flex w-64 cursor-default flex-col gap-3 rounded-lg border bg-popover p-3 text-sm text-popover-foreground shadow-lg"
      // The header drags the panel, which using a setting must not.
      onPointerDown={(event) => event.stopPropagation()}
    >
      <fieldset className="flex gap-3">
        <legend className="mb-1 font-semibold">Theme</legend>
        {THEMES.map(({ label, value }) => (
          <label key={label} className="flex items-center gap-1">
            <input
              type="radio" name="couch-theme" className="accent-primary" checked={theme === value}
              onChange={() => {
                setChosen(value);
                setTheme(value);
              }}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <label className="flex items-center gap-2">
        Opacity
        <Slider
          className="h-8 min-w-0 flex-1" min={MIN_OPACITY} max={100} step={5} value={opacity}
          // Saved as it changes: keyboards and screen readers have no "drop".
          onChange={(event) => onOpacity(Number(event.target.value))}
        />
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox" className="accent-primary" checked={showTab}
          onChange={(event) => onShowTab(event.target.checked)}
        />
        Show edge tab when closed
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox" className="accent-primary" checked={flying}
          onChange={(event) => onFlying(event.target.checked)}
        />
        Show flying emoji
      </label>
      {version && <p className="text-xs text-muted-foreground">Couch v{version}</p>}
    </div>
  );
}

export function Settings(props: SettingsProps) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className="flex"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        setOpen(false);
        // Focus goes back to the button, as the control that had it is gone.
        event.currentTarget.querySelector('button')?.focus();
      }}
    >
      <Button
        variant="ghost" size="icon" className="size-8" aria-label="Settings" title="Settings"
        aria-expanded={open} onClick={() => setOpen(!open)}
      >
        <SettingsIcon aria-hidden="true" />
      </Button>
      {open && <Menu {...props} />}
    </div>
  );
}
