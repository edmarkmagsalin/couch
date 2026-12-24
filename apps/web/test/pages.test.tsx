import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';

const render = (path: string) => renderToStaticMarkup(<App path={path} />);

describe('pages', () => {
  it('shows each route', () => {
    expect(render('/')).toContain('Watch together');
    expect(render('/privacy/')).toContain('What Couch handles');
    expect(render('/terms')).toContain('No warranty');
    expect(render('/remote')).toContain('ready yet');
  });
});
