# Azim & Co. admin

The admin panel and CMS for Azim & Co.: products, stock, ledger and website content.
Next.js 16 (App Router), React 19, Tailwind 4, shadcn/ui, Redux Toolkit + RTK Query.

Design rules for every screen: [DESIGN.md](DESIGN.md). Product context: [PRODUCT.md](PRODUCT.md).

## Develop

Needs Node 22.13 or later and the Azim API (`azim-backend`).

```sh
npm install
npm run dev            # http://localhost:3001, API at API_URL (default http://127.0.0.1:4000)
```

`/api/*` and `/media/*` are rewritten to `API_URL`, so the browser only talks to this app and the
session cookie stays first-party. Rewrites are read when `next dev` or `next build` starts.

"View store" opens `NEXT_PUBLIC_STORE_URL` (default http://localhost:3000). It is built into the app,
so set it when `next build` runs.

Checks: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.

## Clicking through it safely

Stock changes write ledger rows that can never be erased, so do not try things out against the
real database. `scripts/ui-backend.sh` runs a scratch API on port 4001 with its own database
(`azim_ui`), uploads folder and a temporary admin account:

```sh
scripts/ui-backend.sh setup                  # once: database, migrations, seed, temporary admin
scripts/ui-backend.sh start                  # API on :4001, foreground
API_URL=http://127.0.0.1:4001 npm run dev    # in another terminal
```

The temporary admin's email and password are in `$TMPDIR/azim-ui/credentials` (outside the
repositories). `scripts/ui-backend.sh account` makes another one. Ten failed logins from one
address lock login for 15 minutes; restarting the scratch API clears that.
