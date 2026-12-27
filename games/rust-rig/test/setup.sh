#!/bin/bash
# Once per machine, needs internet: what the game and its tests need. bash games/rust-rig/test/setup.sh
set -e
cd "$(dirname "$0")/.."
npm install --no-audit --no-fund
if ! node -e "require('playwright')" 2>/dev/null; then
  npm install --no-save --no-audit --no-fund playwright
  npx playwright install --with-deps chromium
fi
echo "ready: node test/page.cjs"
