#!/usr/bin/env python3
"""把 finish.zip 的 21 張卡面模板烘焙成 WebP，並重建 card-assets.json。

文字真實來源是 src/data/cards.json（標題、固定效果、解釋、deck）；
本腳本只讀本機 finish.zip（不進版控）＋cards.json，輸出
public/assets/cards/card-meme-NN.webp（長邊 <=1200px、單張 <=300KB）
與對應的 card-assets.json 登記（classroom-use＋sourceNote，不捏造來源 URL）。

用法：
  python3 scripts/bake_meme_cards.py [finish.zip 路徑] [--check]
--check 只驗證輸出存在且在預算內，不重烘焙。
字型：Noto Sans CJK TC（Regular/Bold TTC，index 3 為 TC 臉）。
"""

import io
import json
import re
import sys
import zipfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
CARDS_JSON = ROOT / "src/data" / "cards.json"
ASSETS_JSON = ROOT / "src/data" / "card-assets.json"
OUT_DIR = ROOT / "public" / "assets" / "cards"

FONT_REGULAR = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
FONT_BOLD = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
FONT_INDEX = 3  # TTC index 3 = Noto Sans CJK TC

MAX_LONG_EDGE = 1200
MAX_BYTES = 300 * 1024
WEBP_QUALITY = 82

CREDIT = "使用者提供 finish.zip 卡面模板（課堂使用）"
BADGE_COLORS = {"chance": (123, 63, 160), "fate": (176, 42, 48)}  # 紫＝機會、紅＝命運（與棋盤型別色一致）
BADGE_CHARS = {"chance": "機", "fate": "命"}
INK = (43, 33, 24)


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size, index=FONT_INDEX)


def fit_font(draw: ImageDraw.ImageDraw, text: str, path: str, start: int, max_width: int) -> ImageFont.FreeTypeFont:
    size = start
    while size > 18:
        f = font(path, size)
        if draw.textlength(text, font=f) <= max_width:
            return f
        size -= 2
    return font(path, size)


def wrap(draw: ImageDraw.ImageDraw, text: str, f: ImageFont.FreeTypeFont, max_width: int) -> list[str]:
    # 英文字詞整詞不斷行；CJK 與標點逐字斷行；空白在行首略過、行尾不保留。
    tokens = re.findall(r"[A-Za-z0-9]+|[^A-Za-z0-9\s]|\s+", text)
    lines: list[str] = []
    current = ""
    for token in tokens:
        if token.isspace():
            if current and not current.endswith(" "):
                current += " "
            continue
        trial = current + token
        if current.strip() and draw.textlength(trial, font=f) > max_width:
            lines.append(current.rstrip())
            current = token
        else:
            current = trial
    if current.strip():
        lines.append(current.rstrip())
    return lines


def draw_wrapped(draw, x, y, text, f, max_width, line_height, ink=INK):
    for line in wrap(draw, text, f, max_width):
        draw.text((x, y), line, font=f, fill=ink)
        y += line_height
    return y


def effect_text(gpu: int) -> str:
    sign = "+" if gpu > 0 else "−" if gpu < 0 else ""
    return f"固定效果：{sign}{abs(gpu)} GPU" if gpu != 0 else "固定效果：0 GPU"


def bake(card: dict, template: Image.Image) -> Image.Image:
    img = template.convert("RGB").copy()
    draw = ImageDraw.Draw(img)
    nn = int(card["id"][-2:])

    # 左上角圓形徽章：機會＝「機」、命運＝「命」
    cx, cy, r = 108, 112, 44
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=BADGE_COLORS[card["deck"]], outline=(255, 255, 255), width=4)
    badge_font = font(FONT_BOLD, 46)
    ch = BADGE_CHARS[card["deck"]]
    draw.text((cx, cy), ch, font=badge_font, fill=(255, 255, 255), anchor="mm")

    # 標題（白字＋深色描邊，在三種模板的標題列上都可讀）
    title_font = fit_font(draw, card["title"], FONT_BOLD, 48, 790)
    draw.text((178, cy), card["title"], font=title_font, fill=(255, 255, 255), anchor="lm",
              stroke_width=2, stroke_fill=(60, 30, 10))

    eff = effect_text(card["effect"]["gpu"])
    if nn <= 6:
        # 橘色模板：細長條放固定效果、大框放解釋
        eff_font = fit_font(draw, eff, FONT_BOLD, 36, 820)
        draw.text((140, 1083), eff, font=eff_font, fill=INK, anchor="lm")
        box = (140, 1148, 965, 1330)
    else:
        # 洋紅／青綠模板：同一個大框，第一行固定效果、其後解釋
        box = (140, 1092, 965, 1330)
        eff_font = fit_font(draw, eff, FONT_BOLD, 40, 820)
        draw.text((box[0], box[1]), eff, font=eff_font, fill=INK)
        box = (box[0], box[1] + 62, box[2], box[3])

    max_w = box[2] - box[0]
    size = 37
    while size > 24:
        f = font(FONT_REGULAR, size)
        lines = wrap(draw, card["explanation"], f, max_w)
        if len(lines) * (size + 14) <= box[3] - box[1]:
            break
        size -= 1
    draw_wrapped(draw, box[0], box[1], card["explanation"], font(FONT_REGULAR, size), max_w, size + 14)
    return img


def encode_webp(img: Image.Image) -> bytes:
    w, h = img.size
    scale = min(1.0, MAX_LONG_EDGE / max(w, h))
    if scale < 1.0:
        img = img.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="WEBP", quality=WEBP_QUALITY)
    return buf.getvalue()


def load_templates(zip_path: Path) -> dict[int, Image.Image]:
    templates: dict[int, Image.Image] = {}
    with zipfile.ZipFile(zip_path) as zf:
        for name in zf.namelist():
            base = Path(name).name
            if base.endswith(".png") and base[:2].isdigit():
                with zf.open(name) as fh:
                    templates[int(base[:2])] = Image.open(io.BytesIO(fh.read()))
    return templates


def write_assets(cards: list[dict]) -> None:
    assets = []
    for card in cards:
        nn = card["id"][-2:]
        path = OUT_DIR / f"{card['id']}.webp"
        assets.append({
            "id": card["id"],
            "cardId": card["id"],
            "path": f"/assets/cards/{card['id']}.webp",
            "kind": "meme",
            "title": f"{card['title']}（迷因卡）",
            "credit": CREDIT,
            "sourceNote": f"使用者提供 finish.zip #{nn}",
            "rights": "classroom-use",
            "alt": f"「{card['title']}」迷因卡面，含固定效果「{effect_text(card['effect']['gpu'])}」與 AI 素養解釋。",
            "bytes": path.stat().st_size,
        })
    ASSETS_JSON.write_text(
        json.dumps({"assets": assets}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def check(cards: list[dict]) -> int:
    ok = True
    total = 0
    for card in cards:
        path = OUT_DIR / f"{card['id']}.webp"
        if not path.exists():
            print(f"缺圖：{path}")
            ok = False
            continue
        size = path.stat().st_size
        total += size
        with Image.open(path) as im:
            long_edge = max(im.size)
        if size > MAX_BYTES or long_edge > MAX_LONG_EDGE:
            print(f"超預算：{card['id']} bytes={size} long_edge={long_edge}")
            ok = False
    if total > 12 * 1024 * 1024:
        print(f"總量超預算：{total} bytes")
        ok = False
    print("check:", "OK" if ok else "FAIL", f"total={total}")
    return 0 if ok else 1


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    zip_path = Path(args[0]) if args else ROOT / "finish.zip"
    cards = json.loads(CARDS_JSON.read_text(encoding="utf-8"))["cards"]
    if "--check" in sys.argv:
        return check(cards)
    if not zip_path.exists():
        print(f"找不到來源 zip：{zip_path}（請先把 finish.zip 放在 repo 根目錄或傳入路徑）", file=sys.stderr)
        return 1
    templates = load_templates(zip_path)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    total = 0
    for card in cards:
        nn = int(card["id"][-2:])
        if nn not in templates:
            print(f"模板缺少 #{nn:02d}", file=sys.stderr)
            return 1
        data = encode_webp(bake(card, templates[nn]))
        if len(data) > MAX_BYTES:
            print(f"單張超預算：{card['id']} {len(data)} bytes", file=sys.stderr)
            return 1
        (OUT_DIR / f"{card['id']}.webp").write_bytes(data)
        total += len(data)
        print(f"{card['id']}.webp  {len(data)} bytes")
    write_assets(cards)
    print(f"共 {len(cards)} 張，總量 {total} bytes（上限 {12 * 1024 * 1024}）")
    return check(cards)


if __name__ == "__main__":
    raise SystemExit(main())
