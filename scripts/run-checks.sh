#!/usr/bin/env bash
# 跑 Next.js 專案的完整檢查：Vitest、TypeScript、ESLint。
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
pnpm test
pnpm typecheck
pnpm lint
