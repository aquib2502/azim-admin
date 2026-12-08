#!/usr/bin/env bash
# A scratch copy of the Azim API for clicking through the admin in a browser.
#
# Browser checks write stock ledger rows that can never be erased, so they must not touch the
# owner's `azim` database or the API container on port 4000. This runs a second API from the
# backend's source on port 4001, against its own database `azim_ui` in the same PostgreSQL
# container, with its own upload folder and a temporary admin account.
#
#   scripts/ui-backend.sh setup     create azim_ui if missing, migrate, seed, add a temporary admin
#   scripts/ui-backend.sh start     run the API on port 4001 in the foreground (Ctrl+C stops it)
#   scripts/ui-backend.sh account   add another temporary admin account
#
# Then start the admin against it:  API_URL=http://127.0.0.1:4001 npm run dev
#
# The temporary admin's email and password are generated on each `setup` or `account` and written
# only to "$UI_STATE_DIR/credentials" (outside both repositories, readable by you only). Nothing
# here is ever hardcoded. It never drops, resets or removes a database, volume or container.
#
# Environment (all optional):
#   BACKEND_DIR      the azim-backend checkout             default: ../azim-backend beside this repo
#   UI_STATE_DIR     uploads and credentials               default: $TMPDIR/azim-ui (or /tmp/azim-ui)
#   UI_API_PORT      port of the scratch API               default: 4001
#   UI_DB_NAME       scratch database                      default: azim_ui (must not be azim or azim_test)
#   DB_CONTAINER     PostgreSQL container                  default: azim-backend-db-1
#   DATABASE_URL     a URL for the backend's database; only its user, password, host and port are used.
#                    Default: read from $BACKEND_DIR/.env at run time.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="${BACKEND_DIR:-$here/../azim-backend}"
BACKEND_DIR="$(cd "$BACKEND_DIR" && pwd)"
UI_STATE_DIR="${UI_STATE_DIR:-${TMPDIR:-/tmp}/azim-ui}"
UI_API_PORT="${UI_API_PORT:-4001}"
UI_DB_NAME="${UI_DB_NAME:-azim_ui}"
DB_CONTAINER="${DB_CONTAINER:-azim-backend-db-1}"
ADMIN_ORIGIN="${ADMIN_ORIGIN:-http://localhost:3001}"

die() { echo "ui-backend: $*" >&2; exit 1; }

case "$UI_DB_NAME" in
  azim | azim_test) die "refusing to use the database '$UI_DB_NAME': it is not a scratch database" ;;
  *[!a-z0-9_]* | "") die "UI_DB_NAME may hold only a-z, 0-9 and _" ;;
esac
[ "$UI_API_PORT" != "4000" ] || die "port 4000 belongs to the owner's API container"
case "$UI_STATE_DIR" in
  "$here"* | "$BACKEND_DIR"*) die "UI_STATE_DIR must be outside both repositories" ;;
esac

# The backend's database URL, from the environment or its .env, with the database name swapped.
base_url="${DATABASE_URL:-}"
if [ -z "$base_url" ] && [ -f "$BACKEND_DIR/.env" ]; then
  base_url="$(grep -E '^DATABASE_URL=' "$BACKEND_DIR/.env" | tail -n 1 | cut -d= -f2- | tr -d '"'"'"'\r')"
fi
[ -n "$base_url" ] || die "set DATABASE_URL or create $BACKEND_DIR/.env"
scratch_url="$(printf '%s' "$base_url" | sed -E "s#^(postgres(ql)?://[^/]+)/[^?]*#\\1/$UI_DB_NAME#")"
case "$scratch_url" in
  */"$UI_DB_NAME" | */"$UI_DB_NAME"\?*) ;;
  *) die "could not point DATABASE_URL at $UI_DB_NAME" ;;
esac

uploads="$UI_STATE_DIR/uploads"
# Git for Windows: hand Node a Windows path, not an MSYS one.
if command -v cygpath >/dev/null 2>&1; then uploads="$(cygpath -m "$uploads")"; fi
credentials="$UI_STATE_DIR/credentials"

backend_env() {
  env NODE_ENV=development \
    PORT="$UI_API_PORT" \
    DATABASE_URL="$scratch_url" \
    UPLOAD_DIR="$uploads" \
    ALLOWED_ORIGINS="$ADMIN_ORIGIN" \
    INTERNAL_API_KEY= \
    "$@"
}

psql_in_container() {
  docker exec -i "$DB_CONTAINER" psql -v ON_ERROR_STOP=1 -U azim -d postgres -tA "$@"
}

create_database() {
  if [ "$(psql_in_container -c "SELECT 1 FROM pg_database WHERE datname = '$UI_DB_NAME'")" = "1" ]; then
    echo "Database $UI_DB_NAME exists"
  else
    psql_in_container -c "CREATE DATABASE $UI_DB_NAME" >/dev/null
    echo "Created database $UI_DB_NAME"
  fi
}

random_hex() { node -e "process.stdout.write(require('crypto').randomBytes($1).toString('hex'))"; }

add_account() {
  local email password
  email="ui-$(random_hex 4)@example.test"
  password="$(random_hex 18)"
  # admin:create reads the password twice from stdin; it never appears in arguments or the process list.
  printf '%s\n%s\n' "$password" "$password" |
    (cd "$BACKEND_DIR" && backend_env npm run --silent admin:create -- "$email") >/dev/null
  mkdir -p "$UI_STATE_DIR"
  umask 077
  printf 'email=%s\npassword=%s\n' "$email" "$password" >"$credentials"
  chmod 600 "$credentials" 2>/dev/null || true
  echo "Temporary admin $email; its password is in $credentials"
}

setup() {
  mkdir -p "$uploads"
  create_database
  (cd "$BACKEND_DIR" && backend_env npx prisma migrate deploy)
  (cd "$BACKEND_DIR" && backend_env npm run --silent seed)
  add_account
}

start() {
  mkdir -p "$uploads"
  echo "Scratch API on http://127.0.0.1:$UI_API_PORT (database $UI_DB_NAME, uploads $uploads)"
  cd "$BACKEND_DIR"
  exec env NODE_ENV=development PORT="$UI_API_PORT" DATABASE_URL="$scratch_url" UPLOAD_DIR="$uploads" \
    ALLOWED_ORIGINS="$ADMIN_ORIGIN" INTERNAL_API_KEY= npx tsx src/server.ts
}

case "${1:-}" in
  setup) setup ;;
  start) start ;;
  account) add_account ;;
  *) sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 64 ;;
esac
