import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { readSaved } from '../src/remote/saved';

const render = (path: string) => renderToStaticMarkup(<App path={path} />);

describe('saved room', () => {
  it('ignores a broken or missing value', () => {
    expect(readSaved()).toEqual({ username: '', code: '' });
  });
});

describe('pages', () => {
  it('shows each route', () => {
    expect(render('/')).toContain('Watch together');
    expect(render('/')).toContain('id="features"');
    expect(render('/')).toContain('id="how"');
    expect(render('/privacy/')).toContain('What Couch handles');
    expect(render('/terms')).toContain('No warranty');
    expect(render('/remote')).toContain('Create room');
    expect(render('/player')).toContain('ready yet');
  });

  it('keeps the remote link hidden', () => {
    const links = render('/').match(/<a [^>]*href="\/remote"[^>]*>|<a [^>]*class="[^"]*"[^>]*href="\/remote"/g)!;
    expect(links.length).toBeGreaterThan(0);
    expect(links.filter((link) => link.includes('hidden'))).toHaveLength(links.length);
  });
});
