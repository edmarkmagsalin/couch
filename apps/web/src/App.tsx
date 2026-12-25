import { useEffect } from 'react';
import { SiteFooter } from './components/SiteFooter';
import { SiteHeader } from './components/SiteHeader';
import { Home } from './pages/Home';
import { Player } from './pages/Player';
import { Privacy } from './pages/Privacy';
import { Remote } from './pages/Remote';
import { Terms } from './pages/Terms';

function NotReady() {
  return <p className="py-8 text-center text-muted-foreground">This page isn’t ready yet.</p>;
}

const pages = {
  '/': { title: 'Watch together', Page: Home, wide: true },
  '/player': { title: 'Player', Page: Player, wide: true },
  '/privacy': { title: 'Privacy policy', Page: Privacy, wide: true },
  '/remote': { title: 'Remote', Page: Remote },
  '/terms': { title: 'Terms of use', Page: Terms, wide: true },
};

export function App({ path }: { path: string }) {
  const route = path.replace(/(.)\/+$/, '$1');
  const page = pages[route as keyof typeof pages] ?? { title: 'Coming soon', Page: NotReady };
  const { title, Page } = page;

  useEffect(() => {
    document.title = `Couch — ${title}`;
  }, [title]);

  return (
    <>
      <div aria-hidden="true" className="backdrop-glow opacity-90" />
      <div className="relative flex min-h-dvh flex-col">
        <SiteHeader />
        {/* A wide page lays out its own sections. */}
        <main className={'wide' in page ? undefined : 'mx-auto flex w-full max-w-md flex-col gap-3 p-4'}>
          <Page />
        </main>
        <SiteFooter />
      </div>
    </>
  );
}
