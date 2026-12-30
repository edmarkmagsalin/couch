import { Monitor, Moon, Sun } from 'lucide-react';
import { useId } from 'react';
import type { Theme } from './theme';

const OPTIONS = [
  { label: 'System', value: null, Icon: Monitor },
  { label: 'Light', value: 'light', Icon: Sun },
  { label: 'Dark', value: 'dark', Icon: Moon },
] as const;

/** System, light or dark. `null` follows the system. */
export function ThemeSelector({ value, onChange }: {
  value: Theme | null;
  onChange: (theme: Theme | null) => void;
}) {
  // Its own group, so two selectors on a page don't share a choice.
  const name = useId();

  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex gap-1 rounded-full border p-[3px]">
      {OPTIONS.map(({ label, value: option, Icon }) => (
        <label
          key={label} title={label}
          className="relative grid size-[30px] cursor-pointer place-items-center rounded-full opacity-65 has-checked:bg-current/15 has-checked:opacity-100 has-focus-visible:outline-2 has-focus-visible:outline-primary"
        >
          <input
            type="radio" name={name} aria-label={`${label} theme`} checked={value === option}
            className="absolute inset-0 m-0 cursor-pointer opacity-0" onChange={() => onChange(option)}
          />
          <Icon aria-hidden="true" className="size-[17px]" />
        </label>
      ))}
    </div>
  );
}
