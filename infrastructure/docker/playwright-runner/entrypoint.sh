#!/bin/bash
set -euo pipefail

echo "[qaforge-runner] Starting execution..."
echo "[qaforge-runner] JOB_ID=${JOB_ID:-unknown}"
echo "[qaforge-runner] BROWSER=${BROWSER:-chromium} HEADLESS=${HEADLESS:-1}"

if [[ -f .qaforge-run.sh ]]; then
  chmod +x .qaforge-run.sh
  exec sh .qaforge-run.sh
fi

echo "[qaforge-runner] No .qaforge-run.sh found — falling back to Playwright defaults"
npm ci || npm install
npx playwright install --with-deps chromium || true
npx playwright test
