import { useState } from 'react';
import { Button } from './components/button';

/** `Users (x)`, with the names floating over the chat when asked. */
export function UserList({ users, host }: { users: string[]; host: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className="relative w-fit"
      // Focus leaving covers a click elsewhere and tabbing away, inside the Shadow DOM too.
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        setOpen(false);
        event.currentTarget.querySelector('button')?.focus();
      }}
    >
      <Button variant="glass" className="h-7 px-2 text-sm" aria-expanded={open} onClick={() => setOpen(!open)}>
        Users ({users.length})
      </Button>
      {open && (
        // Focusable, so clicking or scrolling the list doesn't close it.
        <ul
          tabIndex={-1}
          className="absolute top-full left-0 z-20 mt-1 max-h-48 w-48 overflow-auto rounded-lg border bg-popover p-2 text-sm text-popover-foreground shadow-lg"
        >
          {users.map((user, index) => (
            <li key={index} className="break-words">{user === host ? `${user} (host)` : user}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
