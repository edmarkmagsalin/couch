import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from './components/button';
import { cn } from './lib/cn';

/** Accepts files dropped anywhere on the page. Returns true while files are dragged over it. */
export function useFileDrop(onFiles: (files: File[]) => void) {
  const [dragging, setDragging] = useState(false);
  const handler = useRef(onFiles);
  handler.current = onFiles;

  useEffect(() => {
    const hasFiles = (event: DragEvent) => !!event.dataTransfer?.types.includes('Files');
    const over = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      // Without this the browser opens the file instead.
      event.preventDefault();
      setDragging(true);
    };
    const leave = (event: DragEvent) => {
      if (!event.relatedTarget) setDragging(false);
    };
    const drop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setDragging(false);
      handler.current([...event.dataTransfer!.files]);
    };
    addEventListener('dragover', over);
    addEventListener('dragleave', leave);
    addEventListener('drop', drop);
    return () => {
      removeEventListener('dragover', over);
      removeEventListener('dragleave', leave);
      removeEventListener('drop', drop);
    };
  }, []);

  return dragging;
}

type DropzoneProps = {
  /** Same format as the `accept` attribute of a file input. */
  accept: string;
  buttonLabel: ReactNode;
  onFiles: (files: File[]) => void;
  /** From `useFileDrop`, which also handles the drop. */
  dragging: boolean;
  children?: ReactNode;
  /** Shown under the choose button. */
  actions?: ReactNode;
};

export function Dropzone({ accept, buttonLabel, onFiles, dragging, children, actions }: DropzoneProps) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <div
      className={cn(
        'grid justify-items-center gap-3 rounded-2xl border-2 border-dashed bg-secondary px-6 py-16 text-center',
        dragging && 'border-primary',
      )}
    >
      {children}
      <Button className="h-11 rounded-full px-5" onClick={() => input.current?.click()}>
        {buttonLabel}
      </Button>
      {actions}
      <input
        ref={input} type="file" accept={accept} hidden
        onChange={(event) => {
          onFiles([...(event.target.files ?? [])]);
          // So choosing the same file again still counts as a change.
          event.target.value = '';
        }}
      />
    </div>
  );
}
