import { useEffect, type ReactNode } from 'react';
import { CONTACT_URL } from '../links';

export type Section = [title: string, text: ReactNode];

export const contact: Section = [
  'Changes and contact',
  <>
    Changes are posted here. Questions:{' '}
    <a className="underline" href={CONTACT_URL}>Edmark’s portfolio and contact</a>.
  </>,
];

const idOf = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export function Document({ title, sections }: { title: string; sections: Section[] }) {
  // The page is drawn after loading, too late for the browser to find the section itself.
  useEffect(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-10 md:grid-cols-[13rem_minmax(0,42rem)] md:gap-16 md:px-6 md:py-14">
      <nav aria-label="Contents" className="hidden self-start text-muted-foreground md:sticky md:top-24 md:block">
        {sections.map(([heading]) => (
          <a key={heading} href={`#${idOf(heading)}`} className="block py-1 hover:text-foreground">{heading}</a>
        ))}
      </nav>
      <article>
        <h1 className="text-4xl font-extrabold tracking-tight md:text-5xl">{title}</h1>
        {/* Set the real date at release. */}
        <p className="mt-2 text-sm text-muted-foreground">Draft for review. Last updated: to be set at release.</p>
        {sections.map(([heading, text]) => (
          <section key={heading} id={idOf(heading)} className="mt-9 scroll-mt-24">
            <h2 className="mb-2 text-xl font-semibold">{heading}</h2>
            <div className="leading-relaxed">{text}</div>
          </section>
        ))}
      </article>
    </div>
  );
}
