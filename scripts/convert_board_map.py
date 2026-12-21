#!/usr/bin/env python3
"""把使用者提供的整張棋盤地圖（board-map.jpg）轉成 2D 與列印共用的素材。

原圖不進版控（.gitignore），本腳本只讀本機原圖，輸出：
  public/assets/board-map.webp          2D 整圖背景（長邊 <=2048）
  public/assets/board-map-print.jpg     列印整圖（長邊 <=3000，500mm 約 150dpi+）
  public/assets/tiles/board-tile-NN.webp 小地圖用格位縮圖（依格界切格）
並把格界座標寫入 src/data/board-map.json（供 2D 熱區定位與列印對位共用）。

格界為手繪原圖量測值（見下方 GRID 常數，單位 px，原圖座標）：
棋盤區 x 84..2450、y 57..2428；底列等距格界經切片逐格核對，
格界以等距 394/395px 經覆蓋線目視核對（見 convert 腳本註解）。

用法：python3 scripts/convert_board_map.py [原圖路徑] [--check]
"""

import io
import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_WEBP = ROOT / "public" / "assets" / "board-map.webp"
OUT_PRINT = ROOT / "public" / "assets" / "board-map-print.jpg"
TILE_DIR = ROOT / "public" / "assets" / "tiles"
REGISTRY_JSON = ROOT / "src/data" / "board-map.json"

WEBP_MAX_EDGE = 2048
PRINT_MAX_EDGE = 3000
TILE_EDGE = 256

# 原圖逐格矩形（px，標尺圖人工校正）：(x0, y0, x1, y1)，依 ringCell 順序 0..19。
# 手繪原圖格界非全域直線，故不採共用格線、逐格量測。
CELL_RECTS: dict[int, tuple[int, int, int, int]] = {
    0: (2030, 2014, 2446, 2416),    # GO 起點（右下）
    1: (1740, 2014, 2030, 2416),    # 基礎 1
    2: (1284, 2014, 1740, 2416),    # 算力補給
    3: (888, 2014, 1284, 2416),     # 進階 3
    4: (470, 2014, 888, 2416),      # 停機維護
    5: (84, 2014, 470, 2416),       # 機會
    6: (84, 1522, 470, 2014),       # 基礎 6（左列最下）
    7: (84, 1242, 470, 1522),       # 綠能機房
    8: (84, 860, 470, 1242),        # 進階 8
    9: (84, 472, 470, 860),         # 挑戰 9
    10: (84, 57, 470, 472),         # 監獄（左上）
    11: (470, 57, 888, 472),        # 資料外洩（頂列）
    12: (888, 57, 1284, 472),       # 進階 12
    13: (1284, 57, 1740, 472),      # 基礎 13
    14: (1740, 57, 2030, 472),      # 違規訓練
    15: (2030, 57, 2446, 472),      # 命運（右上）
    16: (2030, 472, 2446, 860),     # 挑戰 16（右列最上）
    17: (2030, 860, 2446, 1242),    # 模型上線
    18: (2030, 1242, 2446, 1522),   # 進階 18
    19: (2030, 1522, 2446, 2014),   # 挑戰 19（右列最下）
}
# 整圖棋盤區外框（2D 背景與列印鋪滿範圍）
BOARD_RECT = (84, 57, 2446, 2416)
# 2D 熱區採用的共用格線（底列實測 x 界 + 左列實測 y 界；其餘以中央區邊界推算，非縮圖依據）
GRID_X = [84, 470, 888, 1284, 1740, 2030, 2446]
GRID_Y = [57, 472, 860, 1242, 1522, 2014, 2416]


def encode(img: Image.Image, fmt: str, quality: int) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format=fmt, quality=quality)
    return buf.getvalue()


def resize(img: Image.Image, max_edge: int) -> Image.Image:
    w, h = img.size
    scale = min(1.0, max_edge / max(w, h))
    if scale < 1.0:
        img = img.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
    return img


def ring_cell(index: int, side: int = 6) -> tuple[int, int]:
    """與 src/lib/ui.ts ringCell 一致：0 右下順時針。"""
    s = side - 1
    if index <= s:
        return s, s - index
    if index <= s * 2:
        return s - (index - s), 0
    if index <= s * 3:
        return 0, index - s * 2
    return index - s * 3, s


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    src_path = Path(args[0]) if args else ROOT / "board-map.jpg"
    if "--check" in sys.argv:
        ok = OUT_WEBP.exists() and OUT_PRINT.exists() and REGISTRY_JSON.exists()
        print("check:", "OK" if ok else f"FAIL 缺少輸出（{OUT_WEBP} / {OUT_PRINT} / {REGISTRY_JSON}）")
        return 0 if ok else 1
    if not src_path.exists():
        print(f"找不到原始地圖：{src_path}", file=sys.stderr)
        return 1

    img = Image.open(src_path).convert("RGB")
    x0, y0, x1, y1 = BOARD_RECT
    board = img.crop((x0, y0, x1, y1))

    OUT_WEBP.parent.mkdir(parents=True, exist_ok=True)
    OUT_WEBP.write_bytes(encode(resize(board, WEBP_MAX_EDGE), "WEBP", 85))
    OUT_PRINT.write_bytes(encode(resize(board, PRINT_MAX_EDGE), "JPEG", 88))

    TILE_DIR.mkdir(parents=True, exist_ok=True)
    tiles = []
    for index in range(20):
        cell_img = img.crop(CELL_RECTS[index])
        cell_img = resize(cell_img, TILE_EDGE)
        path = TILE_DIR / f"board-tile-{index:02d}.webp"
        data = encode(cell_img, "WEBP", 85)
        path.write_bytes(data)
        tiles.append({
            "tileIndex": index,
            "id": f"board-tile-{index:02d}",
            "path": f"/assets/tiles/board-tile-{index:02d}.webp",
            "bytes": len(data),
        })

    registry = {
        "sourceNote": "使用者提供 board-map.jpg（整張棋盤地圖原圖，不進版控）",
        "webPath": "/assets/board-map.webp",
        "printPath": "/assets/board-map-print.jpg",
        "webBytes": OUT_WEBP.stat().st_size,
        "printBytes": OUT_PRINT.stat().st_size,
        "boardRect": list(BOARD_RECT),
        "gridX": GRID_X,
        "gridY": GRID_Y,
        "cellRects": {str(k): list(v) for k, v in sorted(CELL_RECTS.items())},
        "tiles": tiles,
    }
    REGISTRY_JSON.write_text(
        json.dumps(registry, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"board-map.webp {OUT_WEBP.stat().st_size} bytes; print {OUT_PRINT.stat().st_size} bytes")
    print(f"格位縮圖 {len(tiles)} 張 -> {TILE_DIR}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
