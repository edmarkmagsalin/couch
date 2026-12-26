# Couch

Watch videos together with friends: a Chrome extension that keeps playback in sync and puts the chat beside the video.

- Website: https://couch.salikop.com
- Privacy policy: https://couch.salikop.com/privacy
- Install: https://chromewebstore.google.com/detail/couch/gmdkgopkfgigjphmcogliejciffkglob

## Layout

| Folder | What it is |
|---|---|
| `apps/extension` | Chrome extension (Manifest V3, Chrome 116 or later) |
| `apps/web` | Website, deployed on Vercel |
| `packages/core` | Room protocol, sync rules and types |
| `packages/ui` | Shared components and theme |
| `supabase` | Database migrations and access tests |

## Setup

Needs Node 24 and pnpm.

1. `pnpm install`
2. Create a Supabase project and turn on anonymous sign-ins.
3. Apply the migrations with the Supabase CLI: `supabase link`, then `supabase db push`.
4. Copy the values from `supabase/.env.example` into a `.env` at the repo root.

## Develop

```bash
pnpm --filter @couch/web dev
pnpm --filter @couch/extension build
```

To try the extension, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and select `apps/extension/dist`.

## Check

```bash
pnpm lint && pnpm typecheck && pnpm test
```

## Release

- `pnpm package` builds the extension zip. `VITE_WEB_URL` must be the live `https://` address.
- `pnpm release` bumps the minor version, tags it and pushes. `pnpm release major` bumps the major version, and `pnpm release current` tags the manifest's version without changing it. The release first does a trial build with placeholder values, so it doesn't need `.env`; run `pnpm extension` afterwards before loading `apps/extension/dist` again. GitHub Actions then publishes the zip, using the `VITE_*` repository variables.
