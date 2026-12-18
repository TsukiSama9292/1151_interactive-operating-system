#!/usr/bin/env python3
"""把地圖.zip 的 20 張原創格位插畫轉成 runtime WebP 與列印 JPEG，並重建 tile-art.json。

映射真實來源是 tile-art.json 的 sourceFile（首次產生時以 MAPPING bootstrap，與 spec §C 一致）；腳本只讀本機地圖.zip
（不進版控）＋board.json（取格名寫 alt），輸出：
  public/assets/tiles/tile-NN.webp        runtime（長邊 <=1024、單張 <=300KB）
  public/assets/tiles/print/tile-NN.jpg   列印（長邊 <=1024、供列印稿嵌入）
並寫入 src/data/tile-art.json 登記（rights: original、sourceNote 含原檔名）。

用法：
  python3 scripts/convert_tile_art.py [地圖.zip 路徑] [--check]
--check 只驗證輸出存在且在預算內，不重轉。
"""

import io
import json
import sys
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
BOARD_JSON = ROOT / "src/data" / "board.json"
REGISTRY_JSON = ROOT / "src/data" / "tile-art.json"
RUNTIME_DIR = ROOT / "public" / "assets" / "tiles"
PRINT_DIR = RUNTIME_DIR / "print"

MAX_LONG_EDGE = 1024
MAX_BYTES = 300 * 1024
MAX_TOTAL_BYTES = 6 * 1024 * 1024
WEBP_QUALITY = 82
JPEG_QUALITY = 90

CREDIT = "專案原創（使用者提供地圖.zip）"

# tileIndex -> 地圖.zip 內的原檔名（與 spec §C 映射表一致）
MAPPING: dict[int, str] = {
    0: "未命名的作品 9.PNG",
    1: "IMG_0653.PNG",
    2: "未命名的作品 4.PNG",
    3: "IMG_0656.PNG",
    4: "未命名的作品 5.PNG",
    5: "未命名的作品 2.PNG",
    6: "IMG_0654.PNG",
    7: "未命名的作品 7.PNG",
    8: "IMG_0657.PNG",
    9: "IMG_0660.PNG",
    10: "未命名的作品 10.PNG",
    11: "未命名的作品 3.PNG",
    12: "IMG_0658.PNG",
    13: "IMG_0655.PNG",
    14: "未命名的作品 6.PNG",
    15: "未命名的作品.PNG",
    16: "IMG_0661.PNG",
    17: "未命名的作品 8.PNG",
    18: "IMG_0659.PNG",
    19: "IMG_0662.PNG",
}


def resize(img: Image.Image, max_edge: int) -> Image.Image:
    w, h = img.size
    scale = min(1.0, max_edge / max(w, h))
    if scale < 1.0:
        img = img.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
    return img


def encode(img: Image.Image, fmt: str, quality: int) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format=fmt, quality=quality)
    return buf.getvalue()


def load_mapping() -> dict[int, str]:
    """映射真實來源：已存在的 tile-art.json（sourceFile）優先；首次產生時用下方 MAPPING  bootstrap。"""
    if REGISTRY_JSON.exists():
        tiles = json.loads(REGISTRY_JSON.read_text(encoding="utf-8")).get("tiles", [])
        mapping = {
            int(t["tileIndex"]): t["sourceFile"]
            for t in tiles
            if isinstance(t.get("tileIndex"), int) and isinstance(t.get("sourceFile"), str)
        }
        if len(mapping) == len(MAPPING):
            return mapping
    return dict(MAPPING)


def load_sources(zip_path: Path, wanted: set[str]) -> dict[str, Image.Image]:
    sources: dict[str, Image.Image] = {}
    with zipfile.ZipFile(zip_path) as zf:
        for name in zf.namelist():
            if "__MACOSX" in name:
                continue
            # 此 zip 的中文檔名未設 UTF-8 旗標，Python 以 CP437 解碼成亂碼；還原原始位元組再以 UTF-8 解碼。
            try:
                decoded = name.encode("cp437").decode("utf-8")
            except (UnicodeEncodeError, UnicodeDecodeError):
                decoded = name
            base = Path(decoded).name
            if base in wanted:
                with zf.open(name) as fh:
                    # 保留 alpha：插畫圓角外的透明區要在 WebP 中保留（3D decal 與 2D 才不會出現黑角）。
                    sources[base] = Image.open(io.BytesIO(fh.read())).convert("RGBA")
    return sources


def write_registry(board_tiles: list[dict], mapping: dict[int, str]) -> None:
    names = {t["index"]: t["name"] for t in board_tiles}
    tiles = []
    for index in sorted(mapping):
        webp = RUNTIME_DIR / f"tile-{index:02d}.webp"
        jpg = PRINT_DIR / f"tile-{index:02d}.jpg"
        tiles.append({
            "tileIndex": index,
            "id": f"tile-{index:02d}",
            "sourceFile": mapping[index],
            "path": f"/assets/tiles/tile-{index:02d}.webp",
            "printPath": f"/assets/tiles/print/tile-{index:02d}.jpg",
            "kind": "tile-art",
            "credit": CREDIT,
            "sourceNote": f"使用者提供 地圖.zip {mapping[index]}",
            "rights": "original",
            "alt": f"「{names.get(index, '')}」格位插畫",
            "bytes": webp.stat().st_size,
            "printBytes": jpg.stat().st_size,
        })
    REGISTRY_JSON.write_text(
        json.dumps({"tiles": tiles}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def check() -> int:
    ok = True
    total = 0
    for index in sorted(MAPPING):
        webp = RUNTIME_DIR / f"tile-{index:02d}.webp"
        if not webp.exists():
            print(f"缺圖：{webp}")
            ok = False
            continue
        size = webp.stat().st_size
        total += size
        with Image.open(webp) as im:
            long_edge = max(im.size)
        if size > MAX_BYTES or long_edge > MAX_LONG_EDGE:
            print(f"超預算：tile-{index:02d} bytes={size} long_edge={long_edge}")
            ok = False
    if total > MAX_TOTAL_BYTES:
        print(f"總量超預算：{total} bytes")
        ok = False
    print("check:", "OK" if ok else "FAIL", f"total={total}")
    return 0 if ok else 1


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    zip_path = Path(args[0]) if args else ROOT / "地圖.zip"
    if "--check" in sys.argv:
        return check()
    if not zip_path.exists():
        print(f"找不到來源 zip：{zip_path}（請先把地圖.zip 放在 repo 根目錄或傳入路徑）", file=sys.stderr)
        return 1
    board_tiles = json.loads(BOARD_JSON.read_text(encoding="utf-8"))["tiles"]
    mapping = load_mapping()
    sources = load_sources(zip_path, set(mapping.values()))
    missing = [mapping[i] for i in mapping if mapping[i] not in sources]
    if missing:
        print(f"來源 zip 缺少映射原圖：{missing}", file=sys.stderr)
        return 1
    RUNTIME_DIR.mkdir(parents=True, exist_ok=True)
    PRINT_DIR.mkdir(parents=True, exist_ok=True)
    total = 0
    for index in sorted(mapping):
        original = sources[mapping[index]]
        img = resize(original, MAX_LONG_EDGE)
        webp_data = encode(img, "WEBP", WEBP_QUALITY)
        if len(webp_data) > MAX_BYTES:
            print(f"單張超預算：tile-{index:02d} {len(webp_data)} bytes", file=sys.stderr)
            return 1
        (RUNTIME_DIR / f"tile-{index:02d}.webp").write_bytes(webp_data)
        # 列印版保留原圖解析度（2048），高於 runtime 上限；JPEG 無 alpha，透明區以白底合成。
        print_img = Image.new("RGB", original.size, (255, 255, 255))
        print_img.paste(original, mask=original.split()[3])
        jpg_data = encode(print_img, "JPEG", JPEG_QUALITY)
        (PRINT_DIR / f"tile-{index:02d}.jpg").write_bytes(jpg_data)
        total += len(webp_data)
        print(f"tile-{index:02d}.webp {len(webp_data)} bytes  print {len(jpg_data)} bytes")
    write_registry(board_tiles, mapping)
    print(f"共 {len(MAPPING)} 張，runtime 總量 {total} bytes（上限 {MAX_TOTAL_BYTES}）")
    return check()


if __name__ == "__main__":
    raise SystemExit(main())
