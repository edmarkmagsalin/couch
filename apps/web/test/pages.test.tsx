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
    expect(render('/player')).toContain('Drop a video here');
    expect(render('/nope')).toContain('ready yet');
  });

  it.each(['/', '/privacy', '/terms'])('hides every player and remote link on %s', (path) => {
    const links = render(path).match(/<a [^>]*href="\/(player|remote)"[^>]*>/g)!;
    expect(links.length).toBeGreaterThan(0);
    // React writes `class` before `href` for some links and after it for others.
    expect(links.filter((link) => !/class="[^"]*\bhidden\b/.test(link))).toEqual([]);
  });
});
