import { Button } from '@couch/ui';
import { X } from 'lucide-react';
import { create } from 'qrcode';

/** Drawn here, so the link never leaves the browser. */
export function RoomQr({ link, username, onClose }: { link: string; username: string; onClose: () => void }) {
  const { size, data } = create(link, { errorCorrectionLevel: 'Q' }).modules;
  let path = '';
  data.forEach((dark, i) => {
    if (dark) path += `M${i % size} ${Math.floor(i / size)}h1v1h-1z`;
  });

  return (
    <figure className="m-0 flex basis-full flex-col items-center gap-1">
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
      <Button variant="glass" onClick={onClose}>
        <X aria-hidden="true" />Close
      </Button>
    </figure>
  );
}
