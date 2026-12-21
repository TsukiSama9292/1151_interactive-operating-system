#!/usr/bin/env python3
"""重產 6x6 可列印棋盤、玩家代表物與合成夾具（工單 04）。

幾何（viewBox 990x990 座標系，與 vision.json 一致）：
- 格網 origin (110,110)、cell 130 → 6x6 外圈 20 格（index 由 board.json 決定，0 右下順時針）。
- 四角 ArUco 0-3 置於外框外側（中心 (60,60)/(930,60)/(930,930)/(60,930)），不被格位裁切。
- 代表物展開圖：中央頂面 ArUco 10-13（約 4.5cm）+ 四側面（玩家編號置中+玩家色），摺線以虛線標示。
輸出：src/assets/board-layout.svg、piece-10..13.svg、fixture-board.png/.gray、
src/data/fixture.json、fixture-detection.json。PIL 僅畫夾具灰階圖與縮放列印插畫嵌入圖。
"""
import base64
import io
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SIZE = 6
ORIGIN = 110
CELL = 130
BOARD = 990

board = json.loads((ROOT / "src/data/board.json").read_text(encoding="utf-8"))
config = json.loads((ROOT / "src/data/config.json").read_text(encoding="utf-8"))
tiles = {t["index"]: t for t in board["tiles"]}
markers = json.loads((ROOT / "src/data/aruco-markers.json").read_text(encoding="utf-8"))
patterns = markers["patterns"]

TYPE_FILL = {
    "start": ("#e6f4ea", "#2e7d54"),
    "quiz": ("#eaf2f9", "#4f7fab"),
    "event": ("#faf3e8", "#b8823c"),
    "chance": ("#f0edf7", "#7561a3"),
    "fate": ("#faecea", "#b4432f"),
    "jail": ("#efe9f5", "#5c4a6b"),
}
TYPE_LABEL = {
    "start": "GO",
    "chance": "機會",
    "fate": "命運",
    "jail": "監獄",
}


def ring_cell(index: int):
    """index → (row, col)：0 右下，順時針（與 ui.ts ringCell 一致）。"""
    side = SIZE - 1
    if index <= side:
        return side, side - index
    if index <= side * 2:
        return side - (index - side), 0
    if index <= side * 3:
        return 0, index - side * 2
    return index - side * 3, side


def marker_group(mid: int, x: int, y: int, cell: int) -> str:
    """把 6x6 ArUco 位元花樣畫成 rect 群；1=黑、0=白（最外圈保證全黑邊框）。
    rect 一律用相對座標（0 起），位移只由 <g transform> 負責，避免雙倍位移。"""
    pat = patterns[str(mid)]
    u = cell / 6
    rects = []
    for r in range(6):
        for c in range(6):
            fill = "#000" if pat[r][c] == 1 else "#fff"
            rects.append(
                f'<rect x="{c * u:.1f}" y="{r * u:.1f}" width="{u:.1f}" height="{u:.1f}" fill="{fill}"/>'
            )
    return (
        f'<g data-marker-id="{mid}" transform="translate({x},{y})">'
        + "".join(rects)
        + "</g>"
    )


LEVEL_NAMES = {1: "基礎", 2: "進階", 3: "挑戰"}

# 格磚主題（工單 17）：與 src/lib/tile-models.ts 同一對應，data-theme 供契約測試核對，勿只改一邊。
EVENT_THEME_BY_NAME = {
    "算力補給": "event-energy-tower",
    "停機維護": "event-gate",
    "綠能機房": "event-turbine",
    "資料外洩": "event-lock",
    "違規訓練": "event-gavel",
    "模型上線": "event-rocket",
}


def theme_for_tile(tile) -> str:
    t = tile["type"]
    if t == "start":
        return "go-arch"
    if t == "chance":
        return "chance-device"
    if t == "fate":
        return "fate-crystal"
    if t == "jail":
        return "jail-bars"
    if t == "quiz":
        return f"quiz-{tile.get('level', 1)}"
    return EVENT_THEME_BY_NAME.get(tile.get("name", ""), "event-generic")


def theme_motif(theme_id: str, cx: float, cy: float, color: str) -> str:
    """格面中央上方約 44px 的主題小圖（與 3D 格磚模型同主題、同一套線條語言）。"""
    s = f'fill="none" stroke="{color}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"'
    if theme_id == "go-arch":
        body = f'<path d="M{cx-17:.0f},{cy+13:.0f} V{cy-4:.0f} A17,17 0 0 1 {cx+17:.0f},{cy-4:.0f} V{cy+13:.0f}" {s}/>'
    elif theme_id.startswith("quiz-"):
        level = int(theme_id[-1])
        hh = {1: 20, 2: 28, 3: 36}[level]
        body = (
            f'<rect x="{cx-9:.0f}" y="{cy+14-hh:.0f}" width="18" height="{hh}" {s}/>'
            f'<path d="M{cx-13:.0f},{cy+14-hh:.0f} L{cx:.0f},{cy+14-hh-9:.0f} L{cx+13:.0f},{cy+14-hh:.0f}" {s}/>'
            + "".join(f'<circle cx="{cx + (i-(level-1)/2)*11:.0f}" cy="{cy+24:.0f}" r="2.6" fill="{color}" stroke="none"/>' for i in range(level))
        )
    elif theme_id == "chance-device":
        body = (
            f'<rect x="{cx-13:.0f}" y="{cy-16:.0f}" width="26" height="32" rx="3" {s} transform="rotate(-12 {cx:.0f} {cy:.0f})"/>'
            f'<path d="M{cx:.0f},{cy-7:.0f} L{cx+6:.0f},{cy:.0f} L{cx:.0f},{cy+7:.0f} L{cx-6:.0f},{cy:.0f} Z" {s}/>'
        )
    elif theme_id == "fate-crystal":
        body = (
            f'<path d="M{cx:.0f},{cy-18:.0f} L{cx+5:.0f},{cy-5:.0f} L{cx+18:.0f},{cy:.0f} L{cx+5:.0f},{cy+5:.0f} L{cx:.0f},{cy+18:.0f} L{cx-5:.0f},{cy+5:.0f} L{cx-18:.0f},{cy:.0f} L{cx-5:.0f},{cy-5:.0f} Z" {s}/>'
            f'<circle cx="{cx:.0f}" cy="{cy:.0f}" r="3" fill="{color}" stroke="none"/>'
        )
    elif theme_id == "jail-bars":
        bars = "".join(f'<line x1="{cx+dx:.0f}" y1="{cy-15:.0f}" x2="{cx+dx:.0f}" y2="{cy+15:.0f}" {s}/>' for dx in (-12, 0, 12))
        body = bars + f'<line x1="{cx-18:.0f}" y1="{cy-15:.0f}" x2="{cx+18:.0f}" y2="{cy-15:.0f}" {s}/><line x1="{cx-18:.0f}" y1="{cy+15:.0f}" x2="{cx+18:.0f}" y2="{cy+15:.0f}" {s}/>'
    elif theme_id == "event-energy-tower":
        body = (
            f'<path d="M{cx-11:.0f},{cy+16:.0f} L{cx-6:.0f},{cy-6:.0f} L{cx+6:.0f},{cy-6:.0f} L{cx+11:.0f},{cy+16:.0f}" {s}/>'
            f'<path d="M{cx+3:.0f},{cy-16:.0f} L{cx-5:.0f},{cy-1:.0f} L{cx+1:.0f},{cy-1:.0f} L{cx-3:.0f},{cy+12:.0f}" {s}/>'
        )
    elif theme_id == "event-gate":
        body = (
            f'<rect x="{cx-16:.0f}" y="{cy-10:.0f}" width="6" height="26" {s}/>'
            f'<rect x="{cx+10:.0f}" y="{cy-10:.0f}" width="6" height="26" {s}/>'
            f'<rect x="{cx-20:.0f}" y="{cy-16:.0f}" width="40" height="7" {s}/>'
        )
    elif theme_id == "event-turbine":
        import math
        blades = ""
        for k in range(3):
            a = -math.pi / 2 + k * 2 * math.pi / 3
            blades += f'<line x1="{cx:.0f}" y1="{cy:.0f}" x2="{cx+16*math.cos(a):.0f}" y2="{cy+16*math.sin(a):.0f}" {s}/>'
        body = blades + f'<circle cx="{cx:.0f}" cy="{cy:.0f}" r="3.5" fill="{color}" stroke="none"/><line x1="{cx:.0f}" y1="{cy:.0f}" x2="{cx:.0f}" y2="{cy+18:.0f}" {s}/>'
    elif theme_id == "event-lock":
        body = (
            f'<path d="M{cx-9:.0f},{cy:.0f} V{cy-6:.0f} A9,9 0 0 1 {cx+9:.0f},{cy-6:.0f} V{cy:.0f}" {s}/>'
            f'<rect x="{cx-14:.0f}" y="{cy:.0f}" width="28" height="20" rx="3" {s}/>'
            f'<circle cx="{cx:.0f}" cy="{cy+10:.0f}" r="3" fill="{color}" stroke="none"/>'
        )
    elif theme_id == "event-gavel":
        body = (
            f'<g transform="rotate(35 {cx:.0f} {cy:.0f})">'
            f'<rect x="{cx-13:.0f}" y="{cy-16:.0f}" width="26" height="9" {s}/>'
            f'<line x1="{cx:.0f}" y1="{cy-7:.0f}" x2="{cx:.0f}" y2="{cy+14:.0f}" {s}/></g>'
            f'<line x1="{cx-14:.0f}" y1="{cy+18:.0f}" x2="{cx+14:.0f}" y2="{cy+18:.0f}" {s}/>'
        )
    elif theme_id == "event-rocket":
        body = (
            f'<path d="M{cx:.0f},{cy-18:.0f} C{cx+9:.0f},{cy-8:.0f} {cx+9:.0f},{cy+2:.0f} {cx+9:.0f},{cy+8:.0f} L{cx-9:.0f},{cy+8:.0f} C{cx-9:.0f},{cy+2:.0f} {cx-9:.0f},{cy-8:.0f} {cx:.0f},{cy-18:.0f}" {s}/>'
            f'<circle cx="{cx:.0f}" cy="{cy-2:.0f}" r="3.5" {s}/>'
            f'<path d="M{cx-4:.0f},{cy+12:.0f} L{cx:.0f},{cy+19:.0f} L{cx+4:.0f},{cy+12:.0f}" {s}/>'
        )
    else:
        body = f'<rect x="{cx-12:.0f}" y="{cy-14:.0f}" width="24" height="28" {s}/>'
    return f'<g data-theme-motif="{theme_id}">{body}</g>'


def _text_width(text: str, size: int) -> float:
    """量測文字寬度（SVG 使用者單位）：在本機搜尋 Noto Sans CJK TC 字型量測，失敗時以全角估算。"""
    try:
        from PIL import ImageFont

        font_path = None
        for base in [Path("/usr/share/fonts"), Path.home() / ".fonts"]:
            hits = sorted(base.glob("**/NotoSansCJK-Regular.ttc")) if base.exists() else []
            if hits:
                font_path = hits[0]
                break
        if font_path is None:
            raise FileNotFoundError("找不到 NotoSansCJK-Regular.ttc")
        font = ImageFont.truetype(str(font_path), size, index=3)
        return float(font.getlength(text))
    except Exception:
        return sum(size * (1.0 if ord(ch) > 255 else 0.55) for ch in text)


# 列印插畫路徑真實來源：src/data/tile-art.json 的 printPath（單一登記，勿在此硬編檔名規則）。
_tile_art_registry = {}
_registry_path = ROOT / "src/data" / "tile-art.json"
if _registry_path.exists():
    for _entry in json.loads(_registry_path.read_text(encoding="utf-8")).get("tiles", []):
        _tile_art_registry[int(_entry["tileIndex"])] = _entry.get("printPath", "")


# 整圖格界（原圖 px）真實來源：src/data/board-map.json（轉檔腳本維護）。
BOARD_MAP_RECT = (84, 57, 2450, 2428)
CELL_RECTS: dict[int, tuple[int, int, int, int]] = {}
_board_map_path = ROOT / "src/data" / "board-map.json"
if _board_map_path.exists():
    _bm = json.loads(_board_map_path.read_text(encoding="utf-8"))
    BOARD_MAP_RECT = tuple(_bm.get("boardRect", BOARD_MAP_RECT))
    CELL_RECTS = {int(k): tuple(v) for k, v in _bm.get("cellRects", {}).items()}


def tile_art_data_uri(idx: int):
    """列印插畫 data URI：依登記表讀列印 JPEG，縮到 768px（約 300dpi@65mm 格寬）再 base64。
    缺圖回 None，呼叫端退回向量 motif＋標籤。"""
    rel = _tile_art_registry.get(idx)
    if not rel:
        # 登記表缺漏時退回既有命名規則（public/assets/tiles/print/tile-NN.jpg）。
        rel = f"/assets/tiles/print/tile-{idx:02d}.jpg"
    src = ROOT / "public" / rel.lstrip("/")
    if not src.exists():
        return None
    try:
        from PIL import Image

        img = Image.open(src).convert("RGB")
        img.thumbnail((768, 768), Image.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=85)
        return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    except Exception:
        return None


def board_map_data_uri():
    """整張棋盤地圖 data URI：讀轉檔產出的列印整圖並縮到長邊 2048（約 104dpi@500mm 棋盤區，
    與逐格 768px@65mm 的 300dpi 對齊）；缺圖回 None，呼叫端退回逐格向量版。"""
    src = ROOT / "public" / "assets" / "board-map-print.jpg"
    if not src.exists():
        return None
    try:
        from PIL import Image

        img = Image.open(src).convert("RGB")
        img.thumbnail((2048, 2048), Image.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=85)
        return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    except Exception:
        return None


def direction_arrows_group(start_xy):
    """起點下方的小箭頭：只在起點格（index 0）正下方一點點畫一個向左箭頭
    （從起點沿底邊往左走的第一步），其餘格位不畫箭頭（與 React 覆蓋層同一定義）。
    start_xy 為起點格下緣中心（SVG 座標），箭頭置於其下方 12 單位處。"""
    x, y = start_xy[0], start_xy[1] + 12
    return (
        '<g data-direction-arrows="true">'
        f'<path d="M {x + 22:.0f} {y:.0f} L {x - 22:.0f} {y:.0f} '
        f'M {x - 10:.0f} {y - 11:.0f} L {x - 23:.0f} {y:.0f} L {x - 10:.0f} {y + 11:.0f}" '
        'fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'
        f'<path d="M {x + 22:.0f} {y:.0f} L {x - 22:.0f} {y:.0f} '
        f'M {x - 10:.0f} {y - 11:.0f} L {x - 23:.0f} {y:.0f} L {x - 10:.0f} {y + 11:.0f}" '
        'fill="none" stroke="#1f3a5f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
        "</g>"
    )


def sub_label(tile) -> str:
    if tile["type"] == "quiz":
        level = tile.get("level", 1)
        reward = config.get("questionReward", {}).get(str(level))
        if reward is None:
            reward = config.get("questionReward", {}).get(level, "?")
        return f"{LEVEL_NAMES.get(level, '?')} +{reward}"
    if tile["type"] == "event":
        e = tile.get("effect", {})
        if e.get("goToJail"):
            return "入監"
        if e.get("skipTurns"):
            return f"暫停 {e['skipTurns']} 回合"
        g = e.get("gpu", 0)
        return f"{'+' if g > 0 else ''}{g} GPU"
    return ""


def build_board_svg() -> str:
    corner_xy = [(20, 20), (890, 20), (890, 890), (20, 890)]  # 80x80 角標，中心 (60,60)/(930,60)/(930,930)/(60,930)，落在格網(110..890)外側
    parts = []
    parts.append(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {BOARD} {BOARD}" '
        f'width="500mm" height="500mm" role="img" '
        f'aria-label="大富翁 AI 通識教育棋盤（6x6、20 格），含四角 ArUco 定位標記">'
    )
    parts.append("<title>大富翁 AI 通識教育 — 可列印棋盤（20 格，ArUco DICT_4X4_50；50x50cm）</title>")
    parts.append("<style>")
    parts.append(".tile rect { stroke-width: 3; }")
    parts.append(".tile .tile-frame { fill: none; }")
    parts.append(".tile text { fill: #24313a; font-family: sans-serif; font-weight: 600; }")
    for typ, (fill, stroke) in TYPE_FILL.items():
        parts.append(f".tile-{typ} rect {{ fill: {fill}; stroke: {stroke}; }}")
    parts.append("</style>")
    parts.append(f'<rect width="{BOARD}" height="{BOARD}" fill="#fff"/>')
    board_map_uri = board_map_data_uri()
    # 中央 AI 晶片島（簡化向量：晶片 + 六主題字）——僅整圖缺失時使用，整圖已含中央畫面與標題。
    cx, cy = ORIGIN + CELL, ORIGIN + CELL
    cw = CELL * (SIZE - 2)
    if not board_map_uri:
        parts.append(
            f'<g data-center="chip-island">'
            f'<rect x="{cx}" y="{cy}" width="{cw}" height="{cw}" rx="18" fill="#dcebf5" stroke="#1f3a5f" stroke-width="4"/>'
            f'<rect x="{cx + cw/2 - 90}" y="{cy + cw/2 - 90}" width="180" height="180" rx="24" fill="#1f3a5f"/>'
            f'<rect x="{cx + cw/2 - 48}" y="{cy + cw/2 - 48}" width="96" height="96" rx="14" fill="#b8823c"/>'
            f'<circle cx="{cx + cw/2}" cy="{cy + cw/2}" r="24" fill="#f4f6f8"/>'
            f'<text x="{cx + cw/2}" y="{cy + 70}" text-anchor="middle" font-size="44" font-weight="700" fill="#1f3a5f" font-family="sans-serif">AI 晶片島</text>'
            f'<text x="{cx + cw/2}" y="{cy + cw - 36}" text-anchor="middle" font-size="24" fill="#24313a" font-family="sans-serif">生成式・隱私・偏見・著作權・永續・基礎</text>'
            f"</g>"
        )
    # 格位（依 index 順序輸出，data-tile-index 穩定可查）
    if board_map_uri:
        # 整圖鋪滿棋盤區（ORIGIN..ORIGIN+6*CELL）：列印所見即 2D 地圖；格屬性仍逐格輸出供契約核對，
        # 副標 chip 疊在格下緣。四角 ArUco 維持在棋盤外框（見下方）。
        parts.append(f'<g data-board-map="full">')
        parts.append(
            f'<image x="{ORIGIN}" y="{ORIGIN}" width="{CELL * SIZE}" height="{CELL * SIZE}" '
            f'href="{board_map_uri}" preserveAspectRatio="none" data-board-map-image="true"/>'
        )
        # chip 位置依原圖逐格矩形比例換算到 SVG 座標（原圖格寬不一，勿用等距格位）。
        _bmx0, _bmy0, _bmx1, _bmy1 = BOARD_MAP_RECT
        _bw, _bh = _bmx1 - _bmx0, _bmy1 - _bmy0
        def _map_rect(rect):
            mx0, my0, mx1, my1 = rect
            return (
                ORIGIN + (mx0 - _bmx0) / _bw * (CELL * SIZE),
                ORIGIN + (my0 - _bmy0) / _bh * (CELL * SIZE),
                (mx1 - mx0) / _bw * (CELL * SIZE),
                (my1 - my0) / _bh * (CELL * SIZE),
            )
        for idx in range(20):
            tile = tiles[idx]
            sub = sub_label(tile)
            theme_id = theme_for_tile(tile)
            x, y, w, h = _map_rect(CELL_RECTS[idx])
            parts.append(f'<g data-tile-index="{idx}" data-theme="{theme_id}" class="tile tile-{tile["type"]}">')
            parts.append(f"<title>{tile['name']}{f'，{sub}' if sub else ''}（格位 {idx}）</title>")
            if sub:
                # 副標以實心白 chip 疊在該格下緣（LibreOffice 匯出 PDF 不支援 paint-order 光暈，須避免）。
                font_size = 26
                while font_size > 14 and _text_width(sub, font_size) > w - 24:
                    font_size -= 2
                chip_w = min(w - 8, _text_width(sub, font_size) + 28)
                chip_x = x + w / 2 - chip_w / 2
                chip_y = y + h - 48
                parts.append(f'<rect x="{chip_x:.0f}" y="{chip_y:.0f}" width="{chip_w:.0f}" height="38" rx="10" fill="#ffffff" fill-opacity="0.92"/>')
                parts.append(
                    f'<text x="{x + w/2:.0f}" y="{chip_y + 28:.0f}" text-anchor="middle" font-size="{font_size}">{sub}</text>'
                )
            parts.append("</g>")
        _sx, _sy, _sw, _sh = _map_rect(CELL_RECTS[0])
        parts.append(direction_arrows_group((_sx + _sw / 2, _sy + _sh)))
        parts.append("</g>")
    if not board_map_uri:
        art_uris = {} if board_map_uri else {idx: tile_art_data_uri(idx) for idx in range(20)}
        # 圓角裁切定義（逐格磚面 rect）：插畫以 data URI 嵌入，缺圖退回 motif＋標籤。
        clip_defs: list[str] = []
        for idx in range(20):
            if art_uris[idx]:
                _row, _col = ring_cell(idx)
                _x = ORIGIN + _col * CELL + 3
                _y = ORIGIN + _row * CELL + 3
                clip_defs.append(
                    f'<clipPath id="tileclip-{idx}"><rect x="{_x}" y="{_y}" width="{CELL - 6}" height="{CELL - 6}" rx="10"/></clipPath>'
                )
        if clip_defs:
            parts.append("<defs>" + "".join(clip_defs) + "</defs>")
        for idx in range(20):
            tile = tiles[idx]
            row, col = ring_cell(idx)
            x = ORIGIN + col * CELL + 3
            y = ORIGIN + row * CELL + 3
            w = CELL - 6
            label = TYPE_LABEL.get(tile["type"], tile["name"])
            sub = sub_label(tile)
            theme_id = theme_for_tile(tile)
            stroke_color = TYPE_FILL[tile["type"]][1]
            parts.append(f'<g data-tile-index="{idx}" data-theme="{theme_id}" class="tile tile-{tile["type"]}">')
            parts.append(f"<title>{tile['name']}{f'，{sub}' if sub else ''}（格位 {idx}）</title>")
            parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{w}" rx="10"/>')
            if art_uris[idx]:
                parts.append(
                    f'<image x="{x}" y="{y}" width="{w}" height="{w}" href="{art_uris[idx]}" '
                    f'preserveAspectRatio="xMidYMid slice" clip-path="url(#tileclip-{idx})"/>'
                )
                parts.append(f'<rect class="tile-frame" x="{x}" y="{y}" width="{w}" height="{w}" rx="10" stroke="{stroke_color}"/>')
                if sub:
                    # 副標以實心白 chip 承載（LibreOffice 匯出 PDF 不支援 paint-order 光暈，須避免）。
                    font_size = 26
                    while font_size > 14 and _text_width(sub, font_size) > w - 24:
                        font_size -= 2
                    chip_w = min(w - 8, _text_width(sub, font_size) + 28)
                    chip_x = x + w / 2 - chip_w / 2
                    chip_y = y + w - 48
                    parts.append(f'<rect x="{chip_x:.0f}" y="{chip_y:.0f}" width="{chip_w:.0f}" height="38" rx="10" fill="#ffffff" fill-opacity="0.92"/>')
                    parts.append(
                        f'<text x="{x + w/2:.0f}" y="{chip_y + 28:.0f}" text-anchor="middle" font-size="{font_size}">{sub}</text>'
                    )
            else:
                parts.append(theme_motif(theme_id, x + w / 2, y + 34, stroke_color))
                parts.append(
                    f'<text x="{x + w/2:.0f}" y="{y + w/2 + 14:.0f}" text-anchor="middle" font-size="30">{label}</text>'
                )
                if sub:
                    parts.append(
                        f'<text x="{x + w/2:.0f}" y="{y + w/2 + 46:.0f}" text-anchor="middle" font-size="22">{sub}</text>'
                    )
            parts.append("</g>")
        _r0, _c0 = ring_cell(0)
        _start_xy = (ORIGIN + _c0 * CELL + CELL / 2, ORIGIN + SIZE * CELL)
        parts.append(direction_arrows_group(_start_xy))
    # 四角 ArUco（外框外側，中心 (60,60)/(930,60)/(930,930)/(60,930)）
    for mid, (x, y) in zip([0, 1, 2, 3], corner_xy):
        parts.append(marker_group(mid, x, y, 80))
    # 裁切輔助線（格網外框）
    parts.append(
        f'<rect x="{ORIGIN - 9}" y="{ORIGIN - 9}" width="{CELL * SIZE + 18}" height="{CELL * SIZE + 18}" fill="none" stroke="#24313a" stroke-width="4"/>'
    )
    parts.append("</svg>")
    return "\n".join(parts) + "\n"


PLAYERS = {10: ("玩家 1", "#ff2d95"), 11: ("玩家 2", "#00d5e0"), 12: ("玩家 3", "#b8f000"), 13: ("玩家 4", "#7c3aed")}


def build_piece_svg(pid: int) -> str:
    name, color = PLAYERS[pid]
    # 展開圖 340x340（80mm 寬）：中央頂面 190x190（≈44.7mm），四側面各含玩家編號（置中於側面內）
    top, tsize = 75, 190
    side_w, side_h = 65, 190
    parts = []
    parts.append(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 340" width="80mm" height="80mm" '
        f'role="img" aria-label="玩家代表物 {name}（ArUco {pid}）">'
    )
    parts.append(f"<title>玩家代表物 — {name}（ArUco {pid}；沿虛線摺起，頂面朝上）</title>")
    parts.append('<rect width="340" height="340" fill="#fff"/>')
    # 四側面（含玩家編號置中）
    sides = [
        (top, top - side_w, tsize, side_w), (top, top + tsize, tsize, side_w),
        (top - side_w, top, side_w, tsize), (top + tsize, top, side_w, tsize),
    ]
    for (x, y, w, h) in sides:
        parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{color}" stroke="#24313a" stroke-width="2"/>')
        if w > h:  # 上下側面：文字水平置中
            parts.append(f'<text x="{x + w / 2:.0f}" y="{y + h / 2 + 7:.0f}" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="600">{name}</text>')
        else:  # 左右側面：文字旋轉 90 度置中
            cx, cy = x + w / 2, y + h / 2
            parts.append(f'<text x="{cx:.0f}" y="{cy:.0f}" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" font-size="20" font-weight="600" transform="rotate(-90 {cx:.0f} {cy:.0f})">{name}</text>')
    # 頂面 ArUco（落在摺線圍出的頂面內，與摺線框對齊留白 15 單位 quiet zone）
    parts.append(marker_group(pid, top + 15, top + 15, tsize - 30))
    # 摺線（虛線，圍出頂面）
    parts.append('<g stroke="#b4432f" stroke-width="2" stroke-dasharray="8 6" fill="none">')
    parts.append(f'<line x1="{top}" y1="{top}" x2="{top + tsize}" y2="{top}"/>')
    parts.append(f'<line x1="{top}" y1="{top + tsize}" x2="{top + tsize}" y2="{top + tsize}"/>')
    parts.append(f'<line x1="{top}" y1="{top}" x2="{top}" y2="{top + tsize}"/>')
    parts.append(f'<line x1="{top + tsize}" y1="{top}" x2="{top + tsize}" y2="{top + tsize}"/>')
    parts.append("</g>")
    parts.append("</svg>")
    return "\n".join(parts) + "\n"


def build_fixture():
    """合成俯視夾具：1280x1040 灰階圖，四角標 + 三枚代表物於已知格位（與 vision 幾何一致）。"""
    from PIL import Image, ImageDraw

    W, H = 1280, 1040
    # 棋盤座標 (990) → 影像座標：平移 +70/+25（版面置於畫布左上偏置，模擬鏡頭框）
    OX, OY = 70, 25
    img = Image.new("L", (W, H), 235)
    d = ImageDraw.Draw(img)
    # 棋盤格網底
    d.rectangle([OX + ORIGIN, OY + ORIGIN, OX + ORIGIN + CELL * SIZE, OY + ORIGIN + CELL * SIZE], outline=0, width=4)
    for idx in range(20):
        row, col = ring_cell(idx)
        x0, y0 = OX + ORIGIN + col * CELL, OY + ORIGIN + row * CELL
        d.rectangle([x0, y0, x0 + CELL, y0 + CELL], outline=90, width=2)

    def draw_marker(mid: int, cx: float, cy: float, cell_px: int):
        pat = patterns[str(mid)]
        u = cell_px / 6
        x0, y0 = cx - cell_px / 2, cy - cell_px / 2
        for r in range(6):
            for c in range(6):
                v = 0 if pat[r][c] == 1 else 255
                d.rectangle([x0 + c * u, y0 + r * u, x0 + (c + 1) * u, y0 + (r + 1) * u], fill=v)

    corner_centers = [(60, 60), (930, 60), (930, 930), (60, 930)]
    for mid, (cx, cy) in enumerate(corner_centers):
        draw_marker(mid, OX + cx, OY + cy, 80)

    # 代表物：id 10 在格 17（右邊）、11 在格 9（左邊）、12 在格 2（下邊）
    pieces_spec = [(10, 17), (11, 9), (12, 2)]
    pieces = []
    for pid, tile_idx in pieces_spec:
        row, col = ring_cell(tile_idx)
        cx = OX + ORIGIN + (col + 0.5) * CELL
        cy = OY + ORIGIN + (row + 0.5) * CELL
        draw_marker(pid, cx, cy, 84)
        pieces.append({"id": pid, "tile": tile_idx, "center": [cx, cy]})

    assets = ROOT / "src/assets"
    img.save(assets / "fixture-board.png")
    with open(assets / "fixture-board.gray", "wb") as f:
        f.write(img.tobytes())
    fixture = {
        "image": "assets/fixture-board.png",
        "width": W,
        "height": H,
        "boardCorners": [[OX + cx, OY + cy] for (cx, cy) in corner_centers],
        "boardOrigin": [OX + ORIGIN, OY + ORIGIN],
        "cell": CELL,
        "cornerMarkerSize": 80,
        "pieceMarkerSize": 84,
        "gray": "assets/fixture-board.gray",
        "pieces": pieces,
    }
    (ROOT / "src/data/fixture.json").write_text(
        json.dumps(fixture, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    ids = [0, 1, 2, 3] + [p["id"] for p in pieces]
    cents = [[OX + cx, OY + cy] for (cx, cy) in corner_centers] + [p["center"] for p in pieces]
    (ROOT / "src/data/fixture-detection.json").write_text(
        json.dumps({"ids": ids, "centers": cents}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return fixture


def main():
    assets = ROOT / "src/assets"
    (assets / "board-layout.svg").write_text(build_board_svg(), encoding="utf-8")
    # PDF 不由本腳本直接寫出：以 LibreOffice 向量轉檔重產（見 README 指令），避免重跑清空現有 PDF。
    for pid in (10, 11, 12, 13):
        (assets / f"piece-{pid}.svg").write_text(build_piece_svg(pid), encoding="utf-8")
    build_fixture()
    # vision.json 定版幾何（與上方一致）；其餘欄位（refine/prefilter 等）保留不覆寫。
    vision_path = ROOT / "src/data/vision.json"
    vision = json.loads(vision_path.read_text(encoding="utf-8")) if vision_path.exists() else {}
    vision.update({
        "dictionary": "DICT_4X4_50",
        "cornerIds": [0, 1, 2, 3],
        "playerIds": [10, 11, 12, 13],
        "cornerReference": [[60, 60], [930, 60], [930, 930], [60, 930]],
        "boardOrigin": [ORIGIN, ORIGIN],
        "cell": CELL,
        "size": SIZE,
        "minStableFrames": 3,
    })
    (ROOT / "src/data/vision.json").write_text(
        json.dumps(vision, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print("board-layout.svg / piece-10..13.svg / fixture / vision.json 已重產")


if __name__ == "__main__":
    main()
