import { Button, Slider, type Theme, type ThemeTarget } from '@couch/ui';
import { LogOut, Settings as SettingsIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PanelReply, PanelRequest } from '../panel-messages';
import { readRoom } from '../room-store';
import { MIN_OPACITY } from './size';

const THEMES: { label: string; value: Theme | null }[] = [
  { label: 'System', value: null }, { label: 'Light', value: 'light' }, { label: 'Dark', value: 'dark' },
];

interface SettingsProps {
  host: ThemeTarget;
  setTheme: (theme: Theme | null) => void;
  opacity: number;
  onOpacity: (opacity: number) => void;
}

/** Only mounted while open, so it reads the theme and room as they are now. */
function Menu({ host, setTheme, opacity, onOpacity, onLeft }: SettingsProps & { onLeft: () => void }) {
  const [theme, setChosen] = useState(host.dataset.theme ?? null);
  const [inRoom, setInRoom] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => void readRoom().then((room) => setInRoom(!!room)), []);

  async function leave() {
    const request: PanelRequest = { type: 'room', action: 'leave' };
    try {
      const reply: PanelReply = await chrome.runtime.sendMessage(request);
      if (reply.error) setError(reply.error);
      else onLeft();
    } catch {
      setError('Couch was updated. Reload this page.');
    }
  }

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
      {inRoom && (
        <Button variant="glass" onClick={() => void leave()}>
          <LogOut aria-hidden="true" />Leave room
        </Button>
      )}
      {error && <output className="text-destructive">{error}</output>}
    </div>
  );
}

export function Settings(props: SettingsProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // Focus goes back to the button, as the control that had it is gone.
  function close(container: Element | null) {
    setOpen(false);
    container?.querySelector('button')?.focus();
  }

  return (
    <div
      ref={root}
      className="flex"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        close(event.currentTarget);
      }}
    >
      <Button
        variant="ghost" size="icon" className="size-8" aria-label="Settings" title="Settings"
        aria-expanded={open} onClick={() => setOpen(!open)}
      >
        <SettingsIcon aria-hidden="true" />
      </Button>
      {open && <Menu {...props} onLeft={() => close(root.current)} />}
    </div>
  );
}
