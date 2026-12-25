import { buttonVariants, Button, cn, ThemeToggle } from '@couch/ui';
import { Download, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { RELEASES_URL } from '../links';

const links = [
  { href: '/#features', label: 'Features' },
  { href: '/#how', label: 'How it works' },
  // Secret for now: remove `className` to make a page public.
  { href: '/player', label: 'Player', className: 'hidden' },
  { href: '/remote', label: 'Remote', className: 'hidden' },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-20 border-b bg-background/80 pt-[env(safe-area-inset-top,0px)] backdrop-blur-lg"
      onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
    >
      <div className="relative mx-auto flex h-17 max-w-6xl items-center gap-2 px-4 md:gap-7 md:px-6">
        <a href="/" className="text-2xl font-extrabold tracking-tight text-primary">couch</a>
        {/* The player puts its LOCAL or LINK badge here. */}
        <span id="header-badge" className="empty:hidden" />
        <nav
          id="site-menu" aria-label="Main"
          className={cn(
            'absolute inset-x-0 top-full flex-col gap-1 border-b bg-background px-4 py-3 text-muted-foreground',
            'md:static md:flex md:flex-1 md:flex-row md:gap-7 md:border-0 md:bg-transparent md:p-0',
            open ? 'flex' : 'hidden',
          )}
        >
          {links.map(({ href, label, className }) => (
            <a
              // `md:hidden` so the wide layout can't bring a secret link back.
              key={href} href={href} className={cn('py-1 hover:text-foreground', className && 'hidden md:hidden')}
              onClick={() => setOpen(false)}
            >
              {label}
            </a>
          ))}
        </nav>
        <span className="flex-1 md:hidden" />
        <ThemeToggle />
        <a className={cn(buttonVariants(), 'rounded-full')} href={RELEASES_URL}>
          <Download aria-hidden="true" />Get Couch
        </a>
        <Button
          variant="ghost" size="icon" className="md:hidden" aria-label="Menu" aria-controls="site-menu"
          aria-expanded={open} onClick={() => setOpen(!open)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </Button>
      </div>
    </header>
  );
}
