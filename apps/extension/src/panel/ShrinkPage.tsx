import { useEffect, useState } from 'react';
import { shrink } from './shrink';
import type { Snap } from './size';

/** Players measure themselves again on this event. */
const relayout = () => window.dispatchEvent(new Event('resize'));

/**
 * Shrinks the page beside a docked panel. Where a site sizes itself to the
 * window, the panel simply stays on top.
 */
export function ShrinkPage({ side, space }: { side: Snap; space: number }) {
  const [fullscreen, setFullscreen] = useState(() => !!document.fullscreenElement);

  useEffect(() => {
    const follow = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', follow);
    return () => document.removeEventListener('fullscreenchange', follow);
  }, []);

  useEffect(() => {
    // A fullscreen video keeps the whole screen.
    if (fullscreen) return;
    const restore = shrink(document.documentElement.style, side, space);
    relayout();
    return () => {
      restore();
      relayout();
    };
  }, [side, space, fullscreen]);

  return null;
}
