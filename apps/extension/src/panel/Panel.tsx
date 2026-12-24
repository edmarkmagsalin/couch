import { Button, ThemeToggle, type ThemeStorage, type ThemeTarget } from '@couch/ui';
import { X } from 'lucide-react';

interface PanelProps {
  host: ThemeTarget;
  storage: ThemeStorage;
  onClose: () => void;
}

/** The empty panel. Lobby and chat go in the body. */
export function Panel({ host, storage, onClose }: PanelProps) {
  return (
    <aside
      aria-label="Couch panel"
      className="glass fixed inset-y-3 right-3 isolate flex w-85 max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl shadow-2xl"
    >
      <div aria-hidden="true" className="backdrop-glow" />
      <header className="flex items-center gap-2 border-b p-2">
        <strong className="flex-1 text-xl text-primary">couch</strong>
        <ThemeToggle target={host} storage={storage} />
        <Button variant="glass" size="icon" aria-label="Close panel" title="Close panel" onClick={onClose}>
          <X aria-hidden="true" />
        </Button>
      </header>
      <p className="p-3 text-muted-foreground">Lobby and chat are coming next.</p>
    </aside>
  );
}
