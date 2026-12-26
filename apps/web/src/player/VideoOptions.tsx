import { Button, cn } from '@couch/ui';
import { selectControls, usePlayer } from '@videojs/react';
import { Captions, Minus, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { offsetLabel } from './subtitles';

// Where the skin's fullscreen button is decides where ours go.
type Place = 'over' | 'under-skin-buttons' | 'below';

function findPlace(skin: Element): Place {
  const box = skin.getBoundingClientRect();
  const button = [...skin.querySelectorAll('button[aria-label*="fullscreen" i]:not([role^="menuitem"])')]
    .map((found) => found.getBoundingClientRect())
    .find((rect) => rect.width > 0);
  const atTop = button ? button.top - box.top < box.height / 2 : box.width < 600;
  if (!atTop) return 'over';
  // Nothing outside the player shows in fullscreen.
  return document.fullscreenElement ? 'under-skin-buttons' : 'below';
}

function usePlace(frame: HTMLElement | null) {
  const [place, setPlace] = useState<Place>('over');
  useEffect(() => {
    if (!frame) return;
    let next = 0;
    const update = () => {
      cancelAnimationFrame(next);
      next = requestAnimationFrame(() => {
        if (frame.firstElementChild) setPlace(findPlace(frame.firstElementChild));
      });
    };
    const resized = new ResizeObserver(update);
    resized.observe(frame);
    // The skin itself changes size in fullscreen, while the frame doesn't.
    if (frame.firstElementChild) resized.observe(frame.firstElementChild);
    const changed = new MutationObserver(update);
    changed.observe(frame, { subtree: true, childList: true });
    document.addEventListener('fullscreenchange', update);
    update();
    return () => {
      cancelAnimationFrame(next);
      resized.disconnect();
      changed.disconnect();
      document.removeEventListener('fullscreenchange', update);
    };
  }, [frame]);
  return place;
}

type Props = {
  /** The element around the skin. */
  frame: HTMLElement | null;
  /** Where the buttons go on narrow players. */
  slot: HTMLElement | null;
  /** Null without subtitles. */
  offset: number | null;
  onShift: (by: number) => void;
  onClose: () => void;
};

/** Subtitle sync and close. Render inside the skin, so they stay in fullscreen. */
export function VideoOptions({ frame, slot, offset, onShift, onClose }: Props) {
  const visible = usePlayer(selectControls)?.controlsVisible ?? true;
  const place = usePlace(frame);
  const [bar, setBar] = useState<HTMLDivElement | null>(null);
  const below = place === 'below' && slot !== null;

  // Stops the skin's tap and double-click gestures. `click` must still reach React.
  useEffect(() => {
    if (!bar) return;
    const stop = (event: Event) => event.stopPropagation();
    const events = ['pointerdown', 'pointerup', 'dblclick'];
    events.forEach((name) => bar.addEventListener(name, stop));
    return () => events.forEach((name) => bar.removeEventListener(name, stop));
  }, [bar]);

  const glass = below
    ? 'glass'
    : 'border border-white/25 bg-black/60 text-white focus-visible:outline-white';
  const hover = below ? 'hover:bg-accent' : 'hover:bg-white/20';
  const round = cn('size-9 rounded-full', hover);

  const options = (
    <div
      ref={setBar}
      role="group"
      aria-label="Video options"
      className={cn(
        'flex items-center justify-end gap-2',
        !below && 'absolute right-3 z-10 transition-opacity',
        !below && (place === 'over' ? 'top-3' : 'top-16'),
        !below && !visible && 'pointer-events-none opacity-0 focus-within:pointer-events-auto focus-within:opacity-100',
      )}
    >
      {offset !== null && (
        <div role="group" aria-label="Subtitle sync" className={cn('flex h-9 items-center rounded-full pl-2.5', glass)}>
          <Captions aria-hidden="true" className="size-4.5" />
          <Button variant="ghost" size="icon" className={cn(round, 'text-inherit')} aria-label="Show subtitles earlier" title="Show subtitles earlier" onClick={() => onShift(-0.5)}>
            <Minus aria-hidden="true" />
          </Button>
          <output className="min-w-20 text-center text-[13px]">Sync {offset ? offsetLabel(offset) : '0.0s'}</output>
          <Button variant="ghost" size="icon" className={cn(round, 'text-inherit')} aria-label="Show subtitles later" title="Show subtitles later" onClick={() => onShift(0.5)}>
            <Plus aria-hidden="true" />
          </Button>
        </div>
      )}
      <Button variant="ghost" size="icon" className={cn(round, glass)} aria-label="Close video" title="Close video" onClick={onClose}>
        <X aria-hidden="true" />
      </Button>
    </div>
  );

  return below ? createPortal(options, slot) : options;
}
