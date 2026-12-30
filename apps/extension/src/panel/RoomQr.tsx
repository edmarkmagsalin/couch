import { Button } from '@couch/ui';
import { Link, X } from 'lucide-react';
import { create } from 'qrcode';
import { useEffect, useRef, useState } from 'react';

/** Drawn here, so the link never leaves the browser. */
export function RoomQr({ link, username, onClose }: { link: string; username: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setNote('Remote link copied.');
    } catch {
      setNote('Couldn’t copy. Select the link instead.');
    }
  }

  // No close on cleanup: removing the element is enough, and its late `close` event would shut a reopened one.
  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
  }, []);

  const { size, data } = create(link, { errorCorrectionLevel: 'Q' }).modules;
  let path = '';
  data.forEach((dark, i) => {
    if (dark) path += `M${i % size} ${Math.floor(i / size)}h1v1h-1z`;
  });

  return (
    // Modal, so it sits above the page and the panel whatever their size or opacity.
    <dialog
      ref={dialog} aria-label="Couch Remote QR code" onClose={onClose}
      className="m-auto w-72 max-w-[90vw] rounded-xl border bg-popover p-0 text-popover-foreground shadow-lg backdrop:bg-black/60"
      // The content fills the dialog, so a click on the dialog itself is on the backdrop.
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <figure className="m-0 flex flex-col items-center gap-2 p-4">
        {/* Always black on white, which phone cameras read best. */}
        <svg
          role="img" aria-label="QR code for Couch Remote" shapeRendering="crispEdges"
          viewBox={`-2 -2 ${size + 4} ${size + 4}`} className="w-full max-w-56 rounded-lg bg-white"
        >
          <path d={path} fill="#000" />
        </svg>
        <figcaption className="text-center text-sm text-muted-foreground">
          Scan to open Couch Remote as {username}.
        </figcaption>
        <div className="flex w-full items-center gap-2">
          {/* One click selects it all, for when copying fails. */}
          <span className="min-w-0 flex-1 text-xs break-all text-muted-foreground select-all">{link}</span>
          <Button
            variant="glass" size="icon" className="size-8 shrink-0" aria-label="Copy remote link" title="Copy remote link"
            onClick={() => void copy()}
          >
            <Link aria-hidden="true" />
          </Button>
        </div>
        {/* Here, because the panel’s own notes are behind the modal. */}
        <output className="text-sm empty:sr-only">{note || null}</output>
        <Button variant="glass" onClick={onClose}>
          <X aria-hidden="true" />Close
        </Button>
      </figure>
    </dialog>
  );
}
