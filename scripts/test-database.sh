#!/usr/bin/env bash
# Runs the database-backed suite against a throwaway PostgreSQL cluster.
#
# The trigger, the advisory lock and DST cannot be exercised by the pure interval
# tests, and they must never be exercised against a real database. This creates a
# cluster in a temporary directory, applies every migration from empty, runs the
# suite, and destroys the cluster on the way out -- including on failure.
set -euo pipefail

PG_BIN="${PG_BIN:-/opt/homebrew/opt/postgresql@17/bin}"
PORT="${TEST_PG_PORT:-55432}"
ROOT="$(mktemp -d "${TMPDIR:-/tmp}/booking-testdb.XXXXXX")"
export PATH="$PG_BIN:$PATH"
export LC_ALL=C LANG=C

if ! command -v initdb >/dev/null 2>&1; then
  echo "PostgreSQL binaries not found. Set PG_BIN to a PostgreSQL 14+ bin directory." >&2
  exit 1
fi

cleanup() {
  pg_ctl -D "$ROOT/data" stop -m immediate >/dev/null 2>&1 || true
  rm -rf "$ROOT"
}
trap cleanup EXIT

echo "Creating throwaway cluster in $ROOT"
initdb -D "$ROOT/data" -U postgres --auth=trust -E UTF8 --locale=C >"$ROOT/initdb.log" 2>&1
pg_ctl -D "$ROOT/data" -o "-p $PORT -k $ROOT" -l "$ROOT/server.log" start >/dev/null
for _ in $(seq 1 30); do
  pg_isready -h "$ROOT" -p "$PORT" >/dev/null 2>&1 && break
  sleep 0.5
done
createdb -h "$ROOT" -p "$PORT" -U postgres booking_test

URL="postgresql://postgres@localhost:$PORT/booking_test?host=$ROOT"
echo "Applying migrations"
DATABASE_URL="$URL" DIRECT_URL="$URL" npx prisma migrate deploy >"$ROOT/migrate.log" 2>&1 \
  || { cat "$ROOT/migrate.log"; exit 1; }

echo "Running database suite"
# One file at a time: every file shares this one database.
TEST_DATABASE_URL="$URL" \
DATABASE_URL="$URL" \
DIRECT_URL="$URL" \
TS_NODE_TRANSPILE_ONLY=true \
  node --test --test-concurrency=1 --test-force-exit --loader ts-node/esm tests/database/*.dbtest.ts
