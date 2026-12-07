#!/usr/bin/env bash
# 跑 prototype/tests/ 下所有 node 測試（核心狀態機＋CV 版面夾具）。
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
node --test prototype/tests/*.test.mjs
