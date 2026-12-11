# Azim & Co. admin

The admin panel and CMS for Azim & Co.: stock dashboard and analytics, inventory, ledger, products
and website content. Next.js 16 (App Router), React 19, Tailwind 4, shadcn/ui, Redux Toolkit + RTK
Query.

Design rules for every screen: [DESIGN.md](DESIGN.md). Product context: [PRODUCT.md](PRODUCT.md).

## Run it for development

Needs Node 22.13 or later and the Azim API (`azim-backend`), which also creates admin accounts.

```sh
npm install
npm run dev            # http://localhost:3001, API at http://127.0.0.1:4000
```

Production without Docker: `npm run build`, then `npm start`.

Checks: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.

## Environment variables

| Name | Default | Docker default | Meaning |
|---|---|---|---|
| `API_URL` | `http://127.0.0.1:4000` | `http://api:4000` | Where this app reaches the API. `/api/*` and `/media/*` are rewritten to it |
| `NEXT_PUBLIC_STORE_URL` | `http://localhost:3000` | same | Where "View store" goes: the website as your browser reaches it |

**Both are read when the app is built** (`next build`, or when `next dev` starts), not when it runs.
Next writes the rewrites into the build, and `NEXT_PUBLIC_` values into the browser's JavaScript.
To change one, build again.

The browser only ever talks to this app, so the session cookie stays first-party and the API needs no
CORS. In production the API marks that cookie `Secure`: use HTTPS, or `localhost` in development.

## Docker

On a real server the admin is built and run, with HTTPS in front of it, by
`azim-backend/docker-compose.prod.yml`: follow `azim-backend/docs/deployment.md`. To build and run
the image by itself:

```sh
docker build -t azim-admin \
  --build-arg API_URL=http://api:4000 \
  --build-arg NEXT_PUBLIC_STORE_URL=https://www.example.com .
```

With the API started by `azim-backend`'s development Compose file (`docker-compose.yml`), join its
network so that `api` resolves:

```sh
docker run -d --name azim-admin --restart unless-stopped \
  --network azim-backend_default -p 127.0.0.1:3001:3001 azim-admin
```

For an API running on the host instead, build with `--build-arg API_URL=http://host.docker.internal:4000`
(on Linux also run with `--add-host host.docker.internal:host-gateway`).

The image runs the standalone server as the unprivileged `node` user on port 3001. Its health check
asks for `/login`, so it reports on this app, not on the API. It keeps no data: nothing to mount or
back up.

Before opening it to the internet, put a reverse proxy with HTTPS in front of it, and have the proxy
set `X-Forwarded-For`, **overwriting** whatever the client sent (not adding to it). Never expose the
admin directly: this app passes the header on to the API, so a client that can write it can get past
the login attempt limit.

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
