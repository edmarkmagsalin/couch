import { Card } from '@couch/ui';
import type { ReactNode } from 'react';
import { CONTACT_URL } from '../links';

export type Section = [title: string, text: ReactNode];

export const contact: Section = [
  'Changes and contact',
  <>
    Changes are posted here. Questions:{' '}
    <a className="underline" href={CONTACT_URL}>Edmark’s portfolio and contact</a>.
  </>,
];

export function Document({ title, sections }: { title: string; sections: Section[] }) {
  return (
    <>
      <h1 className="text-2xl font-bold">{title}</h1>
      {/* Set the real date at release. */}
      <p className="text-sm text-muted-foreground">Draft for review. Last updated: to be set at release.</p>
      {sections.map(([heading, text]) => (
        <Card key={heading}>
          <h2 className="mb-1 font-semibold">{heading}</h2>
          <p>{text}</p>
        </Card>
      ))}
    </>
  );
}
