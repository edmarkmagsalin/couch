import { Button, cn, type Theme, type ThemeTarget } from '@couch/ui';
import { ChevronDown, PanelLeft, PanelRight, PictureInPicture2, X } from 'lucide-react';
import { useEffect, useState, type PointerEvent } from 'react';
import type { PanelRequest } from '../panel-messages';
import { DOCKS, useDock, type Dock } from './dock';
import { startDrag, type Drag } from './drag';
import { EdgeTab } from './EdgeTab';
import { PanelRoom } from './PanelRoom';
import { ResizeGrip } from './ResizeGrip';
import { Settings } from './Settings';
import { isToggleShortcut } from './shortcut';
import { ShrinkPage } from './ShrinkPage';
import { HANDLES, SHORT_HEIGHT, fit, place } from './size';
import { tucked, useTuck } from './tuck';
import { NONE_UNREAD } from './unread';
import { useSize } from './useSize';

const PLACES: Record<Dock, { label: string; icon: typeof X; className: string }> = {
  left: { label: 'Dock left', icon: PanelLeft, className: 'inset-y-0 left-0 border-y-0 border-l-0' },
  right: { label: 'Dock right', icon: PanelRight, className: 'inset-y-0 right-0 border-y-0 border-r-0' },
  float: { label: 'Float', icon: PictureInPicture2, className: 'rounded-2xl' },
};

interface PanelProps {
  host: ThemeTarget;
  setTheme: (theme: Theme | null) => void;
  /** Where the toolbar icon asks a hidden panel to show. */
  events: EventTarget;
  startHidden: boolean;
  onHidden: (hidden: boolean) => void;
}

/** The panel’s frame. */
export function Panel({ host, setTheme, events, startHidden, onHidden }: PanelProps) {
  const [savedDock, choose] = useDock();
  const { size, screen, preview, save } = useSize();
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hidden, setHidden] = useState(startHidden);
  const [unread, setUnread] = useState(NONE_UNREAD);
  const [inRoom, setInRoom] = useState(false);
  const top = useTuck();

  useEffect(() => onHidden(hidden), [hidden]);

  // The toolbar icon counts too, even when the edge tab is turned off.
  const waiting = hidden ? unread.count : 0;
  useEffect(() => {
    const message: PanelRequest = { type: 'unread', count: waiting };
    // `id` is gone once the extension is reloaded or removed.
    if (chrome.runtime?.id) void chrome.runtime.sendMessage(message).catch(() => {});
  }, [waiting]);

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

  // The lobby keeps its title bar.
  const short = inRoom && shown.height < SHORT_HEIGHT;
  const grab = (event: PointerEvent<HTMLElement>) =>
    startDrag(event, { dock: savedDock, size, screen, onMove: setDrag, onEnd: drop });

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
          // Docked too, because not every site can shrink to sit beside the panel.
          opacity: size.opacity / 100,
        }}
      >
        <div aria-hidden="true" className="backdrop-glow" />
        {short && (
          // Padded, so the arrow stays clear of the top resize handle.
          <div {...top.props} className="flex shrink-0 cursor-move touch-none justify-center pt-2 select-none" onPointerDown={grab}>
            <button
              type="button" aria-label="Show panel header" title="Show panel header" onClick={top.show}
              className="flex h-5 w-16 cursor-pointer items-center justify-center text-muted-foreground"
            >
              <ChevronDown aria-hidden="true" className="size-4" />
            </button>
          </div>
        )}
        <header
          {...(short ? top.props : undefined)}
          // More room when floating, so the corner handles clear the buttons.
          className={cn(
            'relative z-20 flex cursor-move touch-none items-center gap-1 border-b p-2 select-none',
            dock === 'float' && 'p-3',
            // A set height, so the room row can sit right under it.
            short && cn('absolute inset-x-0 top-0 h-14', tucked(top.shown)),
          )}
          onPointerDown={grab}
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
          <Settings
            host={host} setTheme={setTheme} opacity={size.opacity}
            onOpacity={(opacity) => save({ ...size, opacity })}
            showTab={size.showTab} onShowTab={(showTab) => save({ ...size, showTab })}
            flying={size.flying} onFlying={(flying) => save({ ...size, flying })}
          />
          <Button variant="ghost" size="icon" className="size-8" aria-label="Hide panel" title="Hide panel (Alt+Shift+C)" onClick={() => setHidden(true)}>
            <X aria-hidden="true" />
          </Button>
        </header>
        <PanelRoom
          wide={shown.width > 560} short={short} top={top} hidden={hidden} flying={size.flying} onUnread={setUnread} onInRoom={setInRoom}
        />
        {/* Last, so it isn't the first thing the keyboard reaches. */}
        {(dock === 'float' ? HANDLES : [undefined]).map((handle) => (
          <ResizeGrip
            key={handle ?? 'edge'} handle={handle}
            dock={dock} size={size} screen={screen} onPreview={preview} onSave={save}
          />
        ))}
      </aside>
      {!hidden && dock !== 'float' && <ShrinkPage side={dock} space={shown.width} />}
      {hidden && size.showTab && (
        <EdgeTab
          unread={unread} tab={size.tab} screen={screen}
          onMove={(tab) => save({ ...size, tab })} onClick={() => setHidden(false)}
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
