#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["python-docx>=1.1"]
# ///
"""把 Markdown 企劃書內容填入原始 Word 範本，另存為新的 docx。

設計原則
--------
- 原始範本永遠唯讀：腳本先計算範本 SHA-256，結束後再算一次，兩者不同就報錯。
- 只修改複製出來的副本；輸出檔不可與範本同路徑。
- 範本的標題、說明文字、表格欄位、字型、段落樣式與頁面設定都保留，
  只把 Markdown 的內容接在對應欄位／標題後面，或插入標題下方。
- 不引入第二套 Word 模板；內容來源就是 ``docs/proposal/期末專題企劃書.md``。

用法
----
    uv run scripts/build_proposal_docx.py
    uv run scripts/build_proposal_docx.py \
        --markdown docs/proposal/期末專題企劃書.md \
        --template docs/proposal/archive/期末專題企劃書_原始範本.docx \
        --output docs/proposal/期末專題企劃書_由Markdown產生.docx

若沒有 uv，也可以先 ``pip install python-docx``，再 ``python3`` 執行本檔。

Markdown 對應規則
-----------------
- ``#`` 標題：文件標題，範本已有，不重複填入。
- ``##`` 標題：對應範本的 a3 標題段落（以關鍵字比對，忽略「一、」等編號）。
  - ``題目：…``、``教育科目…：…``、``使用對象：…``：把冒號後的文字接在範本標題後。
  - ``組員資料及分工表``、``SDGs相關性說明``：填入範本既有表格。
  - 其餘標題（前言與介紹、專題心智圖、系統架構圖、工具或技術說明、
    設備及材料、遊戲內容、預期效益、遊戲試玩影片網址、每位組員心得）：
    把標題下的段落、圖片依序插入標題之後。
- Markdown 表格的 ``<br>`` 會在 Word 儲存格裡變成同一儲存格的多個段落。
- 圖片依原始比例縮放，最大 16 cm × 18.7 cm，置中。
"""

from __future__ import annotations

import argparse
import hashlib
import re
import sys
from copy import deepcopy
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.image.image import Image as DocxImage
from docx.oxml.ns import qn
from docx.shared import Emu, Pt
from docx.table import Table
from docx.text.paragraph import Paragraph

# 與 filled docx 一致的內容格式：12pt、標楷體、Times New Roman、左右對齊、首行縮排 2 字。
BODY_FONT = "標楷體"
LATIN_FONT = "Times New Roman"
BODY_SIZE = Pt(12)
FIRST_LINE_INDENT = Pt(24)  # 480 twips
MAX_IMAGE_WIDTH = Emu(5_760_000)  # 16 cm
MAX_IMAGE_HEIGHT = Emu(6_732_000)  # 18.7 cm

FIELD_KEYS = ("題目", "教育科目", "使用對象")
TABLE_KEYS = ("組員資料及分工表", "SDGs相關性說明")
SECTION_KEYS = (
    "前言與介紹",
    "專題心智圖",
    "系統架構圖",
    "工具或技術說明",
    "設備及材料",
    "遊戲內容",
    "預期效益",
    "遊戲試玩影片網址",
    "每位組員心得",
)
ALL_KEYS = set(FIELD_KEYS + TABLE_KEYS + SECTION_KEYS)

HEADING_STYLE_IDS = {"a3"}


class BuildError(RuntimeError):
    """使用者可讀的建置錯誤。"""


# ---------------------------------------------------------------------------
# Markdown 解析
# ---------------------------------------------------------------------------


def _is_table_separator(cells: list[str]) -> bool:
    return bool(cells) and all(re.fullmatch(r":?-{3,}:?", c) for c in cells)


def _parse_table(lines: list[str]) -> list[list[str]]:
    rows: list[list[str]] = []
    for line in lines:
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if _is_table_separator(cells):
            continue
        rows.append(cells)
    if not rows:
        raise BuildError("Markdown 表格是空的。")
    width = len(rows[0])
    for row in rows:
        if len(row) != width:
            raise BuildError(f"Markdown 表格欄位數不一致：{row}")
    return rows


def parse_markdown(path: Path) -> list[tuple]:
    """把 Markdown 解析成 block tuple，支援標題、段落、表格、圖片。"""

    lines = path.read_text(encoding="utf-8").splitlines()
    blocks: list[tuple] = []
    i = 0
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()
        if not stripped:
            i += 1
            continue
        if line.startswith("# "):
            blocks.append(("title", line[2:].strip()))
            i += 1
            continue
        if line.startswith("## "):
            blocks.append(("heading", line[3:].strip()))
            i += 1
            continue
        image = re.fullmatch(r"!\[(.*?)\]\((.*?)\)", stripped)
        if image:
            blocks.append(("image", image.group(1), image.group(2)))
            i += 1
            continue
        if stripped.startswith("|"):
            table_lines = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                table_lines.append(lines[i])
                i += 1
            blocks.append(("table", _parse_table(table_lines)))
            continue

        # 一般段落：直到空行或下一個 block 開頭。
        paragraph = [stripped]
        i += 1
        while i < len(lines):
            nxt = lines[i]
            nxt_stripped = nxt.strip()
            if not nxt_stripped:
                break
            if nxt.startswith(("# ", "## ")) or nxt_stripped.startswith(("|", "![")):
                break
            paragraph.append(nxt_stripped)
            i += 1
        blocks.append(("paragraph", " ".join(paragraph)))

    return blocks


def group_sections(blocks: list[tuple]) -> list[dict]:
    """把 block 依 ``##`` 標題分組；標題前的文件標題與注意事項會忽略。"""

    sections: list[dict] = []
    current: dict | None = None
    for block in blocks:
        if block[0] == "heading":
            current = {"heading": block[1], "content": []}
            sections.append(current)
        elif block[0] == "title":
            continue
        elif current is not None:
            current["content"].append(block)
    return sections


# ---------------------------------------------------------------------------
# 標題比對
# ---------------------------------------------------------------------------


def _normalise_heading(text: str) -> str:
    text = re.sub(r"\s+", "", text)
    text = re.sub(r"^[一二三四五六七八九十百]+、", "", text)
    text = re.sub(r"^\d+[.、]", "", text)
    return text


def heading_key(text: str) -> str:
    """回傳範本／Markdown 標題的穩定 key（忽略編號與括號說明）。"""

    normalised = _normalise_heading(text)
    for key in FIELD_KEYS + TABLE_KEYS:
        if normalised.startswith(key):
            return key
    key = re.split(r"[（(：:]", normalised, maxsplit=1)[0]
    return key


def field_value(markdown_heading: str, key: str) -> str:
    patterns = {
        "題目": r"^題目\s*[：:]\s*(.+)$",
        # 教育科目標題含「如：數學科」，用 greedy 抓最後一個冒號後的值。
        "教育科目": r"^教育科目.*[：:]\s*(.+)$",
        "使用對象": r"^使用對象\s*[：:]\s*(.+)$",
    }
    match = re.match(patterns[key], markdown_heading)
    if not match:
        raise BuildError(f"Markdown 標題「{markdown_heading}」缺少「{key}：值」格式。")
    return match.group(1).strip()


# ---------------------------------------------------------------------------
# Word 寫入工具
# ---------------------------------------------------------------------------


def _style_run(run) -> None:
    run.font.name = LATIN_FONT
    run.font.size = BODY_SIZE
    rpr = run._element.get_or_add_rPr()
    fonts = rpr.get_or_add_rFonts()
    fonts.set(qn("w:ascii"), LATIN_FONT)
    fonts.set(qn("w:hAnsi"), LATIN_FONT)
    fonts.set(qn("w:cs"), LATIN_FONT)
    fonts.set(qn("w:eastAsia"), BODY_FONT)


def _format_paragraph(
    paragraph: Paragraph,
    *,
    align,
    first_line: Pt,
    space_before: Pt = Pt(0),
    space_after: Pt = Pt(0),
) -> None:
    paragraph.alignment = align
    paragraph.paragraph_format.first_line_indent = first_line
    paragraph.paragraph_format.space_before = space_before
    paragraph.paragraph_format.space_after = space_after


def _new_body_paragraph(doc, text: str) -> Paragraph:
    paragraph = doc.add_paragraph()
    _format_paragraph(
        paragraph,
        align=WD_ALIGN_PARAGRAPH.JUSTIFY,
        first_line=FIRST_LINE_INDENT,
    )
    _style_run(paragraph.add_run(text))
    return paragraph


def _new_caption_paragraph(doc, text: str) -> Paragraph:
    paragraph = doc.add_paragraph()
    _format_paragraph(
        paragraph,
        align=WD_ALIGN_PARAGRAPH.CENTER,
        first_line=Pt(0),
    )
    _style_run(paragraph.add_run(text))
    return paragraph


def _new_image_paragraph(doc, image_path: Path) -> Paragraph:
    if not image_path.is_file():
        raise BuildError(f"找不到 Markdown 引用的圖片：{image_path}")

    paragraph = doc.add_paragraph()
    _format_paragraph(
        paragraph,
        align=WD_ALIGN_PARAGRAPH.CENTER,
        first_line=Pt(0),
        space_before=Pt(6),
        space_after=Pt(3),
    )
    run = paragraph.add_run()
    image = DocxImage.from_file(str(image_path))
    scale = min(
        MAX_IMAGE_WIDTH / image.width,
        MAX_IMAGE_HEIGHT / image.height,
        1.0,
    )
    run.add_picture(str(image_path), width=Emu(int(image.width * scale)))
    return paragraph


def _append_heading_value(paragraph: Paragraph, value: str) -> None:
    if not paragraph.text.rstrip().endswith(("：", ":")):
        raise BuildError(
            f"範本標題「{paragraph.text}」看起來已有內容；請使用空白原始範本。"
        )
    _style_run(paragraph.add_run(value))


def _clear_cell(cell) -> Paragraph:
    """清空儲存格，但保留第一個段落的 pPr（對齊、字型等）。"""

    for extra in cell.paragraphs[1:]:
        extra._p.getparent().remove(extra._p)
    paragraph = cell.paragraphs[0]
    for run in list(paragraph.runs):
        run._r.getparent().remove(run._r)
    return paragraph


def _copy_paragraph_format(source: Paragraph, target: Paragraph) -> None:
    if source._p.pPr is not None:
        target._p.insert(0, deepcopy(source._p.pPr))


def _set_cell_text(cell, text: str) -> None:
    paragraph = _clear_cell(cell)
    for index, line in enumerate(text.split("<br>")):
        if index > 0:
            new_paragraph = cell.add_paragraph()
            _copy_paragraph_format(paragraph, new_paragraph)
            paragraph = new_paragraph
        _style_run(paragraph.add_run(line))


def _fill_table(table: Table, rows: list[list[str]], name: str) -> None:
    if len(rows) < 2:
        raise BuildError(f"{name} 表格至少要有標題列與一列資料。")
    header = rows[0]
    if len(table.columns) != len(header):
        raise BuildError(
            f"{name} 表格欄位數不符：範本 {len(table.columns)} 欄，Markdown {len(header)} 欄。"
        )
    if len(table.rows) != len(rows):
        raise BuildError(
            f"{name} 表格列數不符：範本 {len(table.rows)} 列（含標題），"
            f"Markdown {len(rows)} 列（含標題）。"
        )
    for row_index in range(1, len(rows)):
        for column_index, value in enumerate(rows[row_index]):
            _set_cell_text(table.cell(row_index, column_index), value)


def _find_table_after(heading: Paragraph) -> Table:
    element = heading._p.getnext()
    while element is not None:
        if element.tag == qn("w:tbl"):
            return Table(element, heading._parent)
        if element.tag == qn("w:p"):
            candidate = Paragraph(element, heading._parent)
            if candidate.style.style_id in HEADING_STYLE_IDS:
                break
        element = element.getnext()
    raise BuildError(f"找不到標題「{heading.text}」下方的表格。")


def _insert_blocks(doc, anchor_element, blocks: list[tuple], markdown_dir: Path):
    cursor = anchor_element
    for block in blocks:
        kind = block[0]
        if kind == "paragraph":
            paragraph = _new_body_paragraph(doc, block[1])
            cursor.addnext(paragraph._p)
            cursor = paragraph._p
        elif kind == "image":
            paragraph = _new_image_paragraph(doc, markdown_dir / block[2])
            cursor.addnext(paragraph._p)
            cursor = paragraph._p
        elif kind == "table":
            raise BuildError(
                "目前只支援「組員資料及分工表」與「SDGs相關性說明」兩個表格；"
                "其他章節請改用段落或條列文字。"
            )
        else:
            raise BuildError(f"未知的 Markdown block：{block}")
    return cursor


# ---------------------------------------------------------------------------
# 主流程
# ---------------------------------------------------------------------------


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def build(markdown_path: Path, template_path: Path, output_path: Path) -> None:
    if not markdown_path.is_file():
        raise BuildError(f"找不到 Markdown：{markdown_path}")
    if not template_path.is_file():
        raise BuildError(f"找不到原始範本：{template_path}")
    if output_path.resolve() == template_path.resolve():
        raise BuildError("輸出檔不可與原始範本同路徑；範本必須保持唯讀。")
    if output_path.exists():
        raise BuildError(f"輸出檔已存在，請先移除或換路徑：{output_path}")

    template_hash = _sha256(template_path)
    sections = group_sections(parse_markdown(markdown_path))
    if not sections:
        raise BuildError("Markdown 裡找不到任何「##」章節標題。")

    doc = Document(str(template_path))

    # 收集範本標題（a3 樣式），key 對應 Markdown 章節。
    template_headings: dict[str, Paragraph] = {}
    for paragraph in doc.paragraphs:
        if paragraph.style.style_id not in HEADING_STYLE_IDS:
            continue
        key = heading_key(paragraph.text)
        if key in template_headings:
            raise BuildError(f"範本有重複標題 key：{key}")
        template_headings[key] = paragraph

    markdown_keys = [heading_key(section["heading"]) for section in sections]
    if len(set(markdown_keys)) != len(markdown_keys):
        raise BuildError("Markdown 有重複章節標題。")
    missing_in_template = sorted(set(markdown_keys) - set(template_headings))
    missing_in_markdown = sorted(set(template_headings) - set(markdown_keys))
    if missing_in_template:
        raise BuildError(f"範本缺少 Markdown 章節：{missing_in_template}")
    if missing_in_markdown:
        raise BuildError(f"Markdown 缺少範本章節：{missing_in_markdown}")
    unknown = sorted(set(markdown_keys) - ALL_KEYS)
    if unknown:
        raise BuildError(f"未知章節（請更新腳本的 SECTION_KEYS）：{unknown}")

    for section in sections:
        key = heading_key(section["heading"])
        heading = template_headings[key]
        content = section["content"]

        if key in FIELD_KEYS:
            if content:
                raise BuildError(f"「{key}」標題下不應有內容，值請寫在標題同一行。")
            _append_heading_value(heading, field_value(section["heading"], key))
            continue

        if key in TABLE_KEYS:
            tables = [block for block in content if block[0] == "table"]
            others = [block for block in content if block[0] != "table"]
            if others or len(tables) != 1:
                raise BuildError(f"「{key}」標題下必須剛好有一個 Markdown 表格。")
            table = _find_table_after(heading)
            _fill_table(table, tables[0][1], key)
            continue

        _insert_blocks(doc, heading._p, content, markdown_path.parent)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(output_path))

    if _sha256(template_path) != template_hash:
        raise BuildError("原始範本在執行期間被修改了！請立即檢查。")

    print(f"已產出：{output_path}")
    print(f"原始範本未變動：{template_path}")


def main(argv: list[str] | None = None) -> int:
    root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description="把 Markdown 企劃書填入原始 Word 範本。")
    parser.add_argument(
        "--markdown",
        type=Path,
        default=root / "docs/proposal/期末專題企劃書.md",
        help="Markdown 來源（預設：docs/proposal/期末專題企劃書.md）",
    )
    parser.add_argument(
        "--template",
        type=Path,
        default=root / "docs/proposal/archive/期末專題企劃書_原始範本.docx",
        help="原始空白範本（預設：docs/proposal/archive/期末專題企劃書_原始範本.docx）",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=root / "docs/proposal/期末專題企劃書_由Markdown產生.docx",
        help="輸出檔（預設：docs/proposal/期末專題企劃書_由Markdown產生.docx）",
    )
    args = parser.parse_args(argv)

    try:
        build(args.markdown, args.template, args.output)
    except BuildError as error:
        print(f"錯誤：{error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
