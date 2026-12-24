import { Button, cn, Slider, ThemeToggle, type ThemeStorage, type ThemeTarget } from '@couch/ui';
import { PanelLeft, PanelRight, PictureInPicture2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Bubble } from './Bubble';
import { DOCKS, useDock, type Dock } from './dock';
import { startDrag, type Drag } from './drag';
import { PanelRoom } from './PanelRoom';
import { ResizeGrip } from './ResizeGrip';
import { isToggleShortcut } from './shortcut';
import { ShrinkPage } from './ShrinkPage';
import { HANDLES, MIN_OPACITY, fit, place } from './size';
import { NONE_UNREAD } from './unread';
import { useSize } from './useSize';

const PLACES: Record<Dock, { label: string; icon: typeof X; className: string }> = {
  left: { label: 'Dock left', icon: PanelLeft, className: 'inset-y-0 left-0 border-y-0 border-l-0' },
  right: { label: 'Dock right', icon: PanelRight, className: 'inset-y-0 right-0 border-y-0 border-r-0' },
  float: { label: 'Float', icon: PictureInPicture2, className: 'rounded-2xl' },
};

interface PanelProps {
  host: ThemeTarget;
  storage: ThemeStorage;
  /** Where the toolbar icon asks a hidden panel to show. */
  events: EventTarget;
  startHidden: boolean;
  onHidden: (hidden: boolean) => void;
}

/** The panel’s frame. */
export function Panel({ host, storage, events, startHidden, onHidden }: PanelProps) {
  const [savedDock, choose] = useDock();
  const { size, screen, preview, save } = useSize();
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hidden, setHidden] = useState(startHidden);
  const [unread, setUnread] = useState(NONE_UNREAD);

  useEffect(() => onHidden(hidden), [hidden]);

  useEffect(() => {
    const toggle = (event: Event) => {
      if (!isToggleShortcut(event) || (event as KeyboardEvent).repeat) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setHidden((current) => !current);
    };
    const show = () => setHidden(false);
    window.addEventListener('keydown', toggle, true);
    events.addEventListener('couch-show', show);
    return () => {
      window.removeEventListener('keydown', toggle, true);
      events.removeEventListener('couch-show', show);
    };
  }, [events]);
  // Waits for the saved place and size, so the panel doesn't jump.
  if (!savedDock || !size) return null;
  // Nothing is saved until the panel is dropped.
  const dock = drag ? 'float' : savedDock;
  const shown = fit(size, dock, screen);
  const at = dock === 'float' ? place(drag ? { ...size, position: drag.position } : size, shown, screen) : null;

  const drop = (dropped: Drag | null) => {
    setDrag(null);
    if (!dropped) return;
    choose(dropped.snap ?? 'float');
    if (!dropped.snap) save({ ...size, position: dropped.position });
  };

  return (
    <>
      <aside
        aria-label="Couch panel"
        // Invisible, not removed, so the chat stays connected and scrolled.
        className={cn(
          'glass fixed isolate flex max-w-[100vw] flex-col overflow-hidden shadow-2xl',
          PLACES[dock].className, hidden && 'invisible',
        )}
        // A docked side stretches between two edges, so only the other side is set.
        style={{
          left: at?.x,
          top: at?.y,
          width: shown.width,
          height: dock === 'float' ? shown.height : undefined,
          // Docked, the panel sits beside the page, so there is nothing to see through to.
          opacity: dock === 'float' ? size.opacity / 100 : undefined,
        }}
      >
        <div aria-hidden="true" className="backdrop-glow" />
        <header
          // More room when floating, so the corner handles clear the buttons.
          className={cn('flex cursor-move touch-none items-center gap-1 border-b p-2 select-none', dock === 'float' && 'p-3')}
          onPointerDown={(event) => startDrag(event, { dock: savedDock, size, screen, onMove: setDrag, onEnd: drop })}
        >
          <strong className="flex-1 text-xl text-primary">couch</strong>
          {DOCKS.map((option) => {
            const { label, icon: Icon } = PLACES[option];
            return (
              <Button
                key={option} variant={option === dock ? 'default' : 'ghost'} size="icon" className="size-8"
                aria-label={label} title={label} aria-pressed={option === dock} onClick={() => choose(option)}
              >
                <Icon aria-hidden="true" />
              </Button>
            );
          })}
          <ThemeToggle target={host} storage={storage} className="size-8" />
          <Button variant="ghost" size="icon" className="size-8" aria-label="Hide panel" title="Hide panel (Alt+Shift+C)" onClick={() => setHidden(true)}>
            <X aria-hidden="true" />
          </Button>
        </header>
        {dock === 'float' && (
          <label className="flex items-center gap-2 px-3 text-sm text-muted-foreground">
            Opacity
            <Slider
              className="h-8 min-w-0 flex-1" min={MIN_OPACITY} max={100} step={5} value={size.opacity}
              // Saved as it changes: keyboards and screen readers have no "drop".
              onChange={(event) => save({ ...size, opacity: Number(event.target.value) })}
            />
          </label>
        )}
        <PanelRoom wide={shown.width > 560} hidden={hidden} onUnread={setUnread} />
        {/* Last, so it isn't the first thing the keyboard reaches. */}
        {(dock === 'float' ? HANDLES : [undefined]).map((handle) => (
          <ResizeGrip
            key={handle ?? 'edge'} handle={handle}
            dock={dock} size={size} screen={screen} onPreview={preview} onSave={save}
          />
        ))}
      </aside>
      {!hidden && dock !== 'float' && <ShrinkPage side={dock} space={shown.width} />}
      {hidden && (
        <Bubble
          unread={unread} anchor={size.bubble} screen={screen}
          onMove={(bubble) => save({ ...size, bubble })} onClick={() => setHidden(false)}
        />
      )}
      {drag?.snap && (
        <div
          aria-hidden="true"
          className={cn(PLACES[drag.snap].className, 'pointer-events-none fixed border-2 border-dashed border-primary bg-primary/30')}
          style={{ width: fit(size, drag.snap, screen).width }}
        />
      )}
    </>
  );
}
