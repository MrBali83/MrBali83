#!/bin/sh
# Fetches what the local test server needs into test/.tools: PostgreSQL 17, PostgREST and Deno. All free, nothing is installed system-wide.
set -e
cd "$(dirname "$0")"; mkdir -p .tools; cd .tools
[ -f package.json ] || echo '{"private":true}' > package.json
npm i --no-audit --no-fund @embedded-postgres/linux-x64@17.12.0-beta.19 deno@2.9.10
[ -x postgrest ] || curl -sSL https://github.com/PostgREST/postgrest/releases/download/v14.1/postgrest-v14.1-linux-static-x86-64.tar.xz | tar xJ
echo "Ready. Start it with: node test/stack.mjs"
