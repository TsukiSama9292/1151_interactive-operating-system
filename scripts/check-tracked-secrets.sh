#!/usr/bin/env bash
# 追蹤中的檔案不得含機密（token、私鑰、密碼賦值）。always-run。
set -uo pipefail

cd "$(git rev-parse --show-toplevel)"

fail=0
patterns=(
  'ghp_[A-Za-z0-9]\{36\}'
  'github_pat_[A-Za-z0-9_]\{22\}'
  'sk-[A-Za-z0-9]\{20,\}'
  'AKIA[0-9A-Z]\{16\}'
  '-----BEGIN [A-Z ]*PRIVATE KEY-----'
  '(api[_-]?key|secret|token|password)[[:space:]]*[:=][[:space:]]*["'"'"'][^"'"'"']\{8,\}["'"'"']'
)

while IFS= read -r f; do
  case "$f" in
    *.docx|*.png|*.svg|*.pdf|*.jpg|*.jpeg|*.gif|*.zip) continue ;;
  esac
  for p in "${patterns[@]}"; do
    if grep -nE "$p" "$f" 2>/dev/null | grep -v 'example' | head -3 | grep -q .; then
      echo "$f: possible secret matched pattern: $p"
      grep -nE "$p" "$f" | head -3
      fail=1
    fi
  done
done < <(git ls-files)

if [ "$fail" -ne 0 ]; then
  echo "secrets scan FAILED: remove real credentials before committing." >&2
  exit 1
fi
echo "secrets scan: OK"
exit 0
