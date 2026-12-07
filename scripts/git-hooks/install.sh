#!/bin/sh
# 一次性安裝 git hooks（每個 clone 執行一次）：
#   sh scripts/git-hooks/install.sh
# 內容：
#   1. pre-commit install  → .git/hooks/pre-commit（重組 AGENTS.md ＋ 品質閘門）
#   2. 複製 post-commit.sh → .git/hooks/post-commit（全量 gate 通過才 auto-push）
set -eu

cd "$(git rev-parse --show-toplevel)"

if command -v pre-commit >/dev/null 2>&1; then
    pre-commit install
else
    echo "warning: pre-commit not found on PATH; run: uv tool install pre-commit" >&2
    echo "         then re-run this script." >&2
fi

cp scripts/git-hooks/post-commit.sh .git/hooks/post-commit
chmod +x .git/hooks/post-commit

echo "installed:"
echo "  .git/hooks/pre-commit  (pre-commit)"
echo "  .git/hooks/post-commit (auto-push after gates pass)"
echo
echo "dry-run test: AUTO_PUSH_DRY_RUN=1 sh .git/hooks/post-commit"
