#!/usr/bin/env bash
# 檢查 Markdown 內部連結（相對路徑）是否指向存在的檔案。
# 只檢查 docs/ 與 README.md，忽略外部 http(s) 連結與純錨點。
set -uo pipefail

cd "$(git rev-parse --show-toplevel)"

fail=0
while IFS= read -r md; do
  dir=$(dirname "$md")
  # 抓 [text](path) 與 ![](path) 的目標，排除 http/https/mailto/# 開頭
  while IFS= read -r target; do
    [ -z "$target" ] && continue
    path=${target%%#*}
    path=${path//%20/ }
    [ -z "$path" ] && continue
    case "$path" in
      http://*|https://*|mailto:*|'') continue ;;
    esac
    if [ ! -e "$dir/$path" ] && [ ! -e "$path" ]; then
      echo "$md: broken link -> $target"
      fail=1
    fi
  done < <(grep -oE '\]\([^)]+\)' "$md" 2>/dev/null | sed -e 's/^](//' -e 's/)$//')
done < <(find docs -name '*.md' 2>/dev/null; [ -f README.md ] && echo README.md)

if [ "$fail" -ne 0 ]; then
  echo "doc-links FAILED: fix the broken relative links above." >&2
  exit 1
fi
echo "doc-links: OK"
exit 0
