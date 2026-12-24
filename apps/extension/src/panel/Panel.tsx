import { Button, cn, ThemeToggle, type ThemeStorage, type ThemeTarget } from '@couch/ui';
import { PanelBottom, PanelLeft, PanelRight, PictureInPicture2, X } from 'lucide-react';
import { DOCKS, useDock, type Dock } from './dock';
import { PanelRoom } from './PanelRoom';

const PLACES: Record<Dock, { label: string; icon: typeof X; className: string }> = {
  left: { label: 'Dock left', icon: PanelLeft, className: 'inset-y-0 left-0 w-85 border-y-0 border-l-0' },
  bottom: { label: 'Dock bottom', icon: PanelBottom, className: 'inset-x-0 bottom-0 h-80 max-h-[80vh] border-x-0 border-b-0' },
  right: { label: 'Dock right', icon: PanelRight, className: 'inset-y-0 right-0 w-85 border-y-0 border-r-0' },
  float: { label: 'Float', icon: PictureInPicture2, className: 'right-3 bottom-3 h-140 max-h-[calc(100vh-24px)] w-85 rounded-2xl' },
};

interface PanelProps {
  host: ThemeTarget;
  storage: ThemeStorage;
  onClose: () => void;
}

/** The panel’s frame. */
export function Panel({ host, storage, onClose }: PanelProps) {
  const [dock, choose] = useDock();
  // Waits for the saved place, so the panel doesn't jump.
  if (!dock) return null;

  return (
    <aside
      aria-label="Couch panel"
      className={cn('glass fixed isolate flex max-w-[100vw] flex-col overflow-hidden shadow-2xl', PLACES[dock].className)}
    >
      <div aria-hidden="true" className="backdrop-glow" />
      <header className="flex items-center gap-1 border-b p-2">
        <strong className="flex-1 text-xl text-primary">couch</strong>
        {DOCKS.map((place) => {
          const { label, icon: Icon } = PLACES[place];
          return (
            <Button
              key={place} variant={place === dock ? 'default' : 'ghost'} size="icon" className="size-8"
              aria-label={label} title={label} aria-pressed={place === dock} onClick={() => choose(place)}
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
      <PanelRoom wide={dock === 'bottom'} />
    </aside>
  );
}
