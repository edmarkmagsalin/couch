/**
 * Adapts compiled Tailwind CSS for a Shadow DOM on someone else's page:
 * - `rem` follows the page's root font size (10px on some sites), so use px.
 * - `@property` is ignored inside shadow roots, so set the defaults directly.
 */
export function toShadowCss(css: string): string {
  const px = css.replace(
    /(?<![\w-])(\d*\.?\d+)rem\b/g,
    (_, value: string) => `${Number(value) * 16}px`,
  );
  const defaults = [...px.matchAll(/@property\s+(--[\w-]+)\s*\{([^}]*)\}/g)]
    .map(([, name, body]) => {
      const initial = /initial-value:\s*([^;]+)/.exec(body ?? '')?.[1]?.trim();
      return initial ? `${name}:${initial};` : '';
    })
    .join('');
  return defaults
    ? `${px}\n@layer properties{*,::before,::after,::backdrop{${defaults}}}`
    : px;
}
