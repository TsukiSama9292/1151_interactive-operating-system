#!/usr/bin/env bash
# Markdown 不得有行尾空白。接收 pre-commit 傳入的檔案清單。
fail=0
for f in "$@"; do
  if grep -nE '[[:space:]]+$' "$f" >/dev/null 2>&1; then
    echo "$f: trailing whitespace"
    grep -nE '[[:space:]]+$' "$f" | head -5
    fail=1
  fi
done
exit $fail
