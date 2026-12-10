FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS build
# Both are fixed by `next build`: the /api and /media rewrites are written into the build, and
# NEXT_PUBLIC_ values into the browser's JavaScript. Changing either means building again.
# API_URL is the API as this container reaches it; "api" is its Compose service name.
# NEXT_PUBLIC_STORE_URL is the website as the owner's browser reaches it.
ARG API_URL=http://api:4000
ARG NEXT_PUBLIC_STORE_URL=http://localhost:3000
ENV API_URL=$API_URL \
  NEXT_PUBLIC_STORE_URL=$NEXT_PUBLIC_STORE_URL \
  NEXT_OUTPUT=standalone
COPY --from=deps /app/node_modules node_modules
COPY . .
# public/ holds nothing yet, so a fresh checkout does not have the folder.
RUN mkdir -p public && npm run build

FROM base
ENV NODE_ENV=production \
  PORT=3001 \
  HOSTNAME=0.0.0.0
# standalone has the server and its dependencies, but not the static files.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static .next/static
COPY --from=build /app/public public
# The server may write only its own cache.
RUN mkdir -p .next/cache && chown node:node .next/cache
USER node
EXPOSE 3001
# The login page needs no session and no API, so this asks only whether the app itself answers.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --start-interval=2s --retries=3 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/login`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.js"]
