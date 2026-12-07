#!/usr/bin/env bash
# 把 .opencode/prompts/AGENTS.md（頭）＋其餘 *.md（字母排序）組合成根目錄 AGENTS.md。
# 純 shell、無外部依賴，由 pre-commit hook 執行並自動 `git add AGENTS.md`。
# 冪等：內容相同時不寫檔。
set -euo pipefail

cd "$(dirname "$0")/.."

PROMPTS_DIR=".opencode/prompts"
HEADER_NAME="AGENTS.md"
OUT_FILE="AGENTS.md"

[ -d "$PROMPTS_DIR" ] || { echo "error: $PROMPTS_DIR not found" >&2; exit 1; }
[ -f "$PROMPTS_DIR/$HEADER_NAME" ] || { echo "error: $PROMPTS_DIR/$HEADER_NAME not found" >&2; exit 1; }

TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT

cat > "$TMP" <<'BANNER'
<!-- GENERATED — do not edit directly. -->
<!-- Source: .opencode/prompts/AGENTS.md plus every other -->
<!-- .opencode/prompts/*.md (alphabetical). Rebuild with -->
<!-- `bash scripts/build-agents-md.sh`; the pre-commit hook -->
<!-- rebuilds and stages AGENTS.md automatically. -->
BANNER

printf '\n\n' >> "$TMP"
cat "$PROMPTS_DIR/$HEADER_NAME" | sed -e 's/[[:space:]]*$//' >> "$TMP"

# 其餘 fragments，字母排序
frags=()
while IFS= read -r line; do
  frags+=("$line")
done < <(find "$PROMPTS_DIR" -maxdepth 1 -name '*.md' ! -name "$HEADER_NAME" -printf '%f\n' | LC_ALL=C sort)

for name in "${frags[@]}"; do
  printf '\n\n---\n\n<!-- source: %s/%s -->\n\n' "$PROMPTS_DIR" "$name" >> "$TMP"
  sed -e 's/[[:space:]]*$//' "$PROMPTS_DIR/$name" >> "$TMP"
done
printf '\n' >> "$TMP"

if [ -f "$OUT_FILE" ] && cmp -s "$TMP" "$OUT_FILE"; then
  echo "AGENTS.md up to date (${#frags[@]} parts)."
  exit 0
fi

cp "$TMP" "$OUT_FILE"
echo "AGENTS.md rebuilt from $HEADER_NAME + ${frags[*]}."
