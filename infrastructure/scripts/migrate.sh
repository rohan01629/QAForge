#!/bin/bash
# Run Prisma migrations against the configured database
set -euo pipefail

cd "$(dirname "$0")/../../apps/api"
pnpm exec prisma migrate dev
