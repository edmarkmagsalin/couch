import { CONTACT_URL, REPO_URL } from '../links';

const groups = [
  // Player and remote are secret for now: remove one from `secret` to show its link.
  { title: 'Product', links: [['Features', '/#features'], ['Player', '/player'], ['Remote', '/remote']] },
  { title: 'Legal', links: [['Privacy', '/privacy'], ['Terms', '/terms']] },
  { title: 'Project', links: [['GitHub', REPO_URL], ['Contact', CONTACT_URL]] },
];

const secret = ['/player', '/remote'];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t text-muted-foreground">
      <div className="mx-auto flex max-w-6xl flex-wrap gap-x-16 gap-y-8 px-4 py-10 md:px-6">
        <div className="min-w-56 w-full sm:flex-1">
          <p className="text-2xl font-extrabold tracking-tight text-primary">couch</p>
          <p>Watch together, even when you’re apart.</p>
        </div>
        {groups.map(({ title, links }) => (
          <nav key={title} aria-label={title} className="flex flex-col gap-2">
            <h2 className="font-semibold text-foreground">{title}</h2>
            {links.map(([label, href]) => <a key={href} href={href} className={secret.includes(href) ? 'hidden' : 'hover:text-foreground'}>{label}</a>)}
          </nav>
        ))}
      </div>
    </footer>
  );
}
