#!/bin/sh
# Auto-push ONLY after the full gate suite passes.
#
# Why this exists: pre-commit already gates staged files before the commit is
# created, but two cases slip through to an unconditional `git push`:
#   1. `git commit --no-verify` skips the gates entirely;
#   2. the commit touches no gated paths (e.g. docs-only), so pre-commit
#      passes vacuously.
# This hook closes both holes by re-running the whole suite
# (`pre-commit run --all-files`) and pushing only on exit 0.
#
# Notes:
# - This is the tracked source of truth. Install per clone with:
#     sh scripts/git-hooks/install.sh
#   (`pre-commit install` only restores the pre-commit hook, not this.)
# - A non-zero exit here does NOT undo the commit; it only skips the push.
# - Safe test without pushing: AUTO_PUSH_DRY_RUN=1 sh .git/hooks/post-commit

set -u

cd "$(git rev-parse --show-toplevel)" || exit 1

# --- toolchain on PATH (GUI git clients / minimal shells lack these) ---
case ":${PATH}:" in
    *":${HOME}/.local/bin:"*) ;;
    *) PATH="${HOME}/.local/bin:${PATH}" ;;
esac
export PATH

if ! command -v pre-commit >/dev/null 2>&1; then
    echo "[post-commit] pre-commit not found on PATH; skipping auto-push." >&2
    echo "[post-commit] Install it (uv tool install pre-commit) then push manually: git push" >&2
    exit 1
fi

echo "[post-commit] running full gate suite (pre-commit run --all-files)..."
if pre-commit run --all-files; then
    if [ "${AUTO_PUSH_DRY_RUN:-0}" = "1" ]; then
        echo "[post-commit] DRY RUN: gates passed, would run: git push"
    else
        echo "[post-commit] gates passed, pushing..."
        git push
    fi
else
    echo "[post-commit] gates FAILED, skipping auto-push." >&2
    echo "[post-commit] Fix the failures above, amend, or push manually: git push" >&2
    exit 1
fi
