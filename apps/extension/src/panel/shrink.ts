import type { Snap } from './size';

type Style = Pick<CSSStyleDeclaration, 'getPropertyValue' | 'getPropertyPriority' | 'setProperty' | 'removeProperty'>;

/** Makes room beside the page. Returns a function that puts the page’s own styles back. */
export function shrink(style: Style, side: Snap, space: number) {
  const changes: [string, string][] = [[`margin-${side}`, `${space}px`]];
  // Some sites fix the page at full width, which a margin alone can't narrow.
  if (side !== 'bottom') changes.push(['width', 'auto']);

  const before = changes.map(
    ([name]) => [name, style.getPropertyValue(name), style.getPropertyPriority(name)] as const,
  );
  for (const [name, value] of changes) style.setProperty(name, value, 'important');

  return () => {
    for (const [name, value, priority] of before) {
      if (value) style.setProperty(name, value, priority);
      else style.removeProperty(name);
    }
  };
}
