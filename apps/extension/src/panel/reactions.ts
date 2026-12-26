import type { ChatMessage } from '@couch/core';

export const REACTIONS = ['👏', '😂', '♥️', '😱', '😲', '😢', '👋', '👍', '🔥', '😄', '😎', '🥳', '💯', '✨', '🤝', '🔗', '💦', '🧻'];

/** A message that is one of the bar’s emoji and nothing else. */
export const isReaction = ({ sender, text }: ChatMessage) => sender !== 'System' && REACTIONS.includes(text.trim());

const FLY_MS = 2_500;
const MAX_FLYING = 20;
let flying = 0;

/** The page’s biggest video on screen, or the whole window when there is none. */
function videoArea() {
  const [biggest] = [...document.querySelectorAll('video')]
    .map((video) => video.getBoundingClientRect())
    .filter((box) => box.width && box.height)
    .sort((a, b) => b.width * b.height - a.width * a.height);
  return biggest ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
}

/** Floats an emoji up over the video. `layer` is outside the panel, so hiding it changes nothing. */
export function fly(layer: Node, emoji: string) {
  if (document.hidden || flying >= MAX_FLYING) return;
  const box = videoArea();
  const span = document.createElement('span');
  span.textContent = emoji;
  span.setAttribute('aria-hidden', 'true');
  const left = box.left + box.width * (0.15 + Math.random() * 0.7);
  const bottom = Math.max(0, window.innerHeight - box.bottom) + box.height * 0.1;
  span.style.cssText = `position:fixed;left:${left}px;bottom:${bottom}px;z-index:1;font-size:36px;pointer-events:none`;
  layer.appendChild(span);
  flying += 1;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rise = still ? 0 : -box.height * 0.5;
  const animation = span.animate(
    [{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${rise}px)`, opacity: 0 }],
    { duration: FLY_MS, easing: 'ease-out', fill: 'forwards' },
  );
  animation.onfinish = animation.oncancel = () => {
    span.remove();
    flying -= 1;
  };
}
