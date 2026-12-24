import { Button, cn, ThemeToggle, type ThemeStorage, type ThemeTarget } from '@couch/ui';
import { PanelBottom, PanelLeft, PanelRight, PictureInPicture2, X } from 'lucide-react';
import { useState } from 'react';
import { DOCKS, useDock, type Dock } from './dock';
import { startDrag, type Drag } from './drag';
import { PanelRoom } from './PanelRoom';
import { ResizeGrip } from './ResizeGrip';
import { ShrinkPage } from './ShrinkPage';
import { fit, place } from './size';
import { useSize } from './useSize';

const PLACES: Record<Dock, { label: string; icon: typeof X; className: string }> = {
  left: { label: 'Dock left', icon: PanelLeft, className: 'inset-y-0 left-0 border-y-0 border-l-0' },
  bottom: { label: 'Dock bottom', icon: PanelBottom, className: 'inset-x-0 bottom-0 border-x-0 border-b-0' },
  right: { label: 'Dock right', icon: PanelRight, className: 'inset-y-0 right-0 border-y-0 border-r-0' },
  float: { label: 'Float', icon: PictureInPicture2, className: 'rounded-2xl' },
};

interface PanelProps {
  host: ThemeTarget;
  storage: ThemeStorage;
  onClose: () => void;
}

/** The panel’s frame. */
export function Panel({ host, storage, onClose }: PanelProps) {
  const [savedDock, choose] = useDock();
  const { size, screen, preview, save } = useSize();
  const [drag, setDrag] = useState<Drag | null>(null);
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
        className={cn('glass fixed isolate flex max-w-[100vw] flex-col overflow-hidden shadow-2xl', PLACES[dock].className)}
        // A docked side stretches between two edges, so only the other side is set.
        style={{
          left: at?.x,
          top: at?.y,
          width: dock === 'bottom' ? undefined : shown.width,
          height: dock === 'left' || dock === 'right' ? undefined : shown.height,
        }}
      >
        <div aria-hidden="true" className="backdrop-glow" />
        <header
          className="flex cursor-move touch-none items-center gap-1 border-b p-2 select-none"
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
          <Button variant="ghost" size="icon" className="size-8" aria-label="Close panel" title="Close panel" onClick={onClose}>
            <X aria-hidden="true" />
          </Button>
        </header>
        <PanelRoom wide={shown.width > 560} />
        {/* Last, so it isn't the first thing the keyboard reaches. */}
        <ResizeGrip dock={dock} size={size} screen={screen} onPreview={preview} onSave={save} />
      </aside>
      {dock !== 'float' && <ShrinkPage side={dock} space={dock === 'bottom' ? shown.height : shown.width} />}
      {drag?.snap && (
        <div
          aria-hidden="true"
          className={cn(PLACES[drag.snap].className, 'pointer-events-none fixed border-2 border-dashed border-primary bg-primary/30')}
          style={drag.snap === 'bottom'
            ? { height: fit(size, 'bottom', screen).height }
            : { width: fit(size, drag.snap, screen).width }}
        />
      )}
    </>
  );
}
