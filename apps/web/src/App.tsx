import { ThemeToggle } from '@couch/ui';
import { useEffect } from 'react';
import { REPO_URL } from './links';
import { Home } from './pages/Home';
import { Privacy } from './pages/Privacy';
import { Remote } from './pages/Remote';
import { Terms } from './pages/Terms';

const linkClass = 'inline-flex min-h-10 items-center text-sm text-muted-foreground underline';

function NotReady() {
  return <p className="py-8 text-center text-muted-foreground">This page isn’t ready yet.</p>;
}

const pages = {
  '/': { title: 'Watch together', Page: Home },
  '/privacy': { title: 'Privacy policy', Page: Privacy },
  '/remote': { title: 'Remote', Page: Remote },
  '/terms': { title: 'Terms of use', Page: Terms },
};

export function App({ path }: { path: string }) {
  const route = path.replace(/(.)\/+$/, '$1');
  const { title, Page } = pages[route as keyof typeof pages] ?? { title: 'Coming soon', Page: NotReady };

  useEffect(() => {
    document.title = `Couch — ${title}`;
  }, [title]);

  return (
    <>
      <div aria-hidden="true" className="backdrop-glow opacity-90" />
      <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-3 p-4">
        <header className="flex items-center justify-between">
          <a href="/" className="text-xl font-bold text-primary">couch</a>
          <ThemeToggle />
        </header>
        <main className="flex flex-col gap-3">
          <Page />
        </main>
        <footer className="mt-auto flex justify-center gap-4">
          <a className={linkClass} href="/privacy">Privacy</a>
          <a className={linkClass} href="/terms">Terms</a>
          <a className={linkClass} href={REPO_URL}>GitHub</a>
        </footer>
      </div>
    </>
  );
}
