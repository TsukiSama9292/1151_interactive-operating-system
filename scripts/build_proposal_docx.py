#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["python-docx>=1.1,<2"]
# ///
"""由老師的原始範本產生企劃書 docx 與 PDF。

    uv run scripts/build_proposal_docx.py            # 產生 docx 與 PDF
    uv run scripts/build_proposal_docx.py --no-pdf   # 只產生 docx

    原始範本 docs/proposal/archive/期末專題企劃書_原始範本.docx（唯讀）
  ＋ 內容     docs/proposal/期末專題企劃書.md
  → 輸出     docs/proposal/期末專題企劃書.docx、期末專題企劃書.pdf

保證
----
- 每次都從原始範本重新產生，不讀取既有輸出；範本以 SHA-256 鎖定，換過就拒絕執行。
- 只填入內容，不更動範本格式：輸出前會核對樣式、編號、頁面設定、標題與表格標頭。
- docx 與 PDF 都成功才會覆寫正式檔案；相同輸入會產生完全相同的 docx。

Markdown 寫法
-------------
- ``##`` 標題必須與範本標題一一對應且順序相同（編號由範本自動產生，不用寫）；
  只有全文最後可以多一節 ``## 參考文獻``，沿用範本的標題格式接著編號。
- ``## 題目：值`` 這類欄位把值寫在冒號後；兩個表格用 Markdown 表格，``<br>`` 為換段。
- 其他章節可用段落與圖片；「（一）小標」與「姓名：」會與下一段同頁，「圖 1：…」為置中圖說。
- 「[1] …, doi: 10.…」為 IEEE 參考文獻：編號凸排、靠左，``*刊名*`` 轉為斜體。

PDF 需要 LibreOffice 與標楷體；沒有 Times New Roman 時由相同字寬的字型代替。
"""

from __future__ import annotations

import argparse
import hashlib
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from copy import deepcopy
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.image.image import Image as DocxImage
from docx.oxml.ns import qn
from docx.shared import Cm, Pt
from docx.table import Table
from docx.text.paragraph import Paragraph
from lxml import etree

PROPOSAL_DIR = Path(__file__).resolve().parent.parent / "docs/proposal"
TEMPLATE = PROPOSAL_DIR / "archive/期末專題企劃書_原始範本.docx"
TEMPLATE_SHA256 = "041258885c25b4c154c893bcd0b05b51bf502f81d168035903a504e6d5b20c19"
MARKDOWN = PROPOSAL_DIR / "期末專題企劃書.md"
OUTPUT = PROPOSAL_DIR / "期末專題企劃書.docx"

# 內文格式沿用範本：標楷體／Times New Roman、12pt。
CJK_FONT = "標楷體"
LATIN_FONT = "Times New Roman"
BODY_SIZE = Pt(12)
FIRST_LINE_INDENT = Pt(24)  # 兩個字
REFERENCE_INDENT = Pt(28)  # 容得下「[12]」
MAX_IMAGE_WIDTH = Cm(16)
MAX_IMAGE_HEIGHT = Cm(18.7)

HEADING_STYLE_ID = "a3"  # 範本的 List Paragraph，所有章節標題都用它
FIELDS = ("題目", "教育科目", "使用對象")
TABLES = ("組員資料及分工表", "SDGs相關性說明")

REFERENCES = "參考文獻"  # 範本沒有、允許加在最後的章節

IMAGE = re.compile(r"!\[(.*?)\]\((.*?)\)")
SUBHEADING = re.compile(r"（[一二三四五六七八九十]+）[^。]{1,40}|[^\s，。：]{2,4}：")  # 「（一）小標」或心得的「姓名：」
CAPTION = re.compile(r"圖\s*\d+\s*[：:].+")
REFERENCE = re.compile(r"(\[\d+\])\s+(.+doi: 10\.\S+)")  # IEEE 書目


class BuildError(RuntimeError):
    """使用者可讀的建置錯誤。"""


# --- Markdown -----------------------------------------------------------------


def parse_table(lines: list[str]) -> list[list[str]]:
    rows = [[c.strip() for c in line.strip().strip("|").split("|")] for line in lines]
    return [r for r in rows if not all(re.fullmatch(r":?-{3,}:?", c) for c in r)]


def parse_markdown(path: Path) -> list[tuple[str, list[tuple]]]:
    """回傳 [(章節標題, [block, ...]), ...]；第一個 ``##`` 之前的內容範本已有，略過。"""

    sections: list[tuple[str, list[tuple]]] = []
    # 空行分隔 block；標題與圖片即使沒有空行也各自成為一個 block。
    text = re.sub(r"^(#{1,6} .*|!\[.*\]\(.*\))$", r"\n\1\n", path.read_text("utf-8"), flags=re.M)
    for chunk in re.split(r"\n\s*\n", text):
        lines = [line.strip() for line in chunk.splitlines() if line.strip()]
        if not lines:
            continue
        if lines[0].startswith("## "):
            sections.append((lines[0][3:].strip(), []))
            continue
        if not sections:
            continue
        blocks = sections[-1][1]
        if lines[0].startswith("#"):
            raise BuildError(f"不支援的標題層級（小標請寫成「（一）…」）：{lines[0]}")
        if image := IMAGE.fullmatch(lines[0]):
            blocks.append(("image", image[1], image[2]))
        elif all(line.startswith("|") for line in lines):
            blocks.append(("table", parse_table(lines)))
        else:
            blocks.append(("text", " ".join(lines)))
    return sections


def heading_key(text: str) -> str:
    """標題的比對 key：去掉空白、括號說明與冒號後的值。"""

    return re.split(r"[（(：:]", re.sub(r"\s+", "", text), maxsplit=1)[0]


# --- 填入 Word ------------------------------------------------------------------


def add_text(
    paragraph: Paragraph, text: str, *, cjk_font: str = CJK_FONT, italic: bool | None = None
) -> None:
    run = paragraph.add_run(text)
    run.font.size = BODY_SIZE
    run.font.italic = italic
    fonts = run._element.get_or_add_rPr().get_or_add_rFonts()
    for attribute in ("ascii", "hAnsi", "cs"):
        fonts.set(qn(f"w:{attribute}"), LATIN_FONT)
    fonts.set(qn("w:eastAsia"), cjk_font)


def make_reference(doc, number: str, entry: str) -> Paragraph:
    paragraph = doc.add_paragraph()
    paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT  # DOI 很長，左右對齊會把字距拉開
    paragraph.paragraph_format.left_indent = REFERENCE_INDENT
    paragraph.paragraph_format.first_line_indent = -REFERENCE_INDENT
    # 全用西文字型，彎引號與「á」等字元才不會被 Word 當成全形中文字。
    entry = entry.replace("doi: ", "doi:\u00a0")  # DOI 不與前綴拆成兩行
    for index, part in enumerate(f"{number}\t{entry}".split("*")):
        if part:
            add_text(paragraph, part, cjk_font=LATIN_FONT, italic=True if index % 2 else None)
    return paragraph


def make_text(doc, text: str) -> Paragraph:
    if reference := REFERENCE.fullmatch(text):
        return make_reference(doc, *reference.groups())
    paragraph = doc.add_paragraph()
    if CAPTION.fullmatch(text):
        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    else:
        paragraph.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        paragraph.paragraph_format.first_line_indent = FIRST_LINE_INDENT
        if SUBHEADING.fullmatch(text):
            paragraph.paragraph_format.keep_with_next = True
    add_text(paragraph, text)
    return paragraph


def make_image(doc, alt: str, path: Path) -> Paragraph:
    if not path.is_file():
        raise BuildError(f"找不到圖片：{path}")
    image = DocxImage.from_file(str(path))
    scale = min(MAX_IMAGE_WIDTH / image.width, MAX_IMAGE_HEIGHT / image.height, 1.0)
    paragraph = doc.add_paragraph()
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    paragraph.paragraph_format.space_before = Pt(6)
    paragraph.paragraph_format.space_after = Pt(3)
    paragraph.paragraph_format.keep_with_next = True  # 圖與圖說同頁
    shape = paragraph.add_run().add_picture(str(path), width=int(image.width * scale))
    shape._inline.docPr.set("descr", alt)
    return paragraph


def fill_table(table: Table, rows: list[list[str]], name: str) -> None:
    header = [cell.text.strip() for cell in table.rows[0].cells]
    if not rows or rows[0] != header:
        raise BuildError(f"「{name}」的表頭必須與範本相同：{header}")
    if len(rows) != len(table.rows) or any(len(row) != len(header) for row in rows):
        raise BuildError(f"「{name}」必須是 {len(table.rows)} 列（含表頭）× {len(header)} 欄。")
    for row, values in zip(list(table.rows)[1:], rows[1:]):
        for cell, value in zip(row.cells, values):
            first = cell.paragraphs[0]
            for run in list(first.runs):  # 範本預填的編號
                run._r.getparent().remove(run._r)
            for index, line in enumerate(value.split("<br>")):
                paragraph = first if index == 0 else cell.add_paragraph()
                if index and first._p.pPr is not None:
                    paragraph._p.insert(0, deepcopy(first._p.pPr))
                add_text(paragraph, line.strip())


def fill_template(doc, sections: list[tuple[str, list[tuple]]], image_dir: Path) -> None:
    headings = [p for p in doc.paragraphs if p.style.style_id == HEADING_STYLE_ID]
    expected = [heading_key(p.text) for p in headings]
    actual = [heading_key(title) for title, _ in sections]
    if actual and actual[-1] == REFERENCES:
        extra = Paragraph(deepcopy(headings[-1]._p), headings[-1]._parent)
        for run in extra.runs[1:]:
            run._r.getparent().remove(run._r)
        extra.runs[0].text = REFERENCES
        headings.append(extra)
        expected.append(REFERENCES)
    if actual != expected:
        raise BuildError(f"Markdown 章節與範本不一致。\n  範本：{expected}\n  內容：{actual}")

    for heading, key, (title, blocks) in zip(headings, expected, sections):
        if key == REFERENCES:
            cursor.addnext(heading._p)  # 接在最後一節內容之後
        if key in FIELDS:
            # 用範本標題當前綴，標題括號內的冒號（如：數學科）才不會被誤認。
            value = title.removeprefix(heading.text.strip()).strip()
            if blocks or not title.startswith(heading.text.strip()) or not value:
                raise BuildError(f"欄位請寫成「## {heading.text}值」，下方不放內容。")
            add_text(heading, value)
        elif key in TABLES:
            if [block[0] for block in blocks] != ["table"]:
                raise BuildError(f"「{key}」下方必須剛好是一個表格。")
            fill_table(Table(heading._p.getnext(), heading._parent), blocks[0][1], key)
        else:
            if blocks:
                heading.paragraph_format.keep_with_next = True  # 標題不單獨留在頁尾
            cursor = heading._p
            for kind, *args in blocks:
                if kind == "table":
                    raise BuildError(f"「{key}」不支援表格，請改用段落。")
                if kind == "image":
                    paragraph = make_image(doc, args[0], image_dir / args[1])
                else:
                    paragraph = make_text(doc, args[0])
                cursor.addnext(paragraph._p)
                cursor = paragraph._p


# --- 核對與輸出 -----------------------------------------------------------------


def verify_format(template: Path, output: Path) -> None:
    """核對輸出保留了範本的樣式、編號、頁面設定、標題文字與表格標頭。"""

    def snapshot(path: Path) -> dict[str, object]:
        doc = Document(str(path))
        with zipfile.ZipFile(path) as archive:
            parts = {
                name: etree.tostring(etree.fromstring(archive.read(name)), method="c14n")
                for name in ("word/styles.xml", "word/numbering.xml", "word/theme/theme1.xml")
            }
        return {
            **parts,
            "頁面設定": etree.tostring(doc.element.body.sectPr, method="c14n"),
            "表格標頭": [[c.text for c in t.rows[0].cells] for t in doc.tables],
            "表格格式": [etree.tostring(t._tbl.tblPr, method="c14n") for t in doc.tables],
        }

    before, after = snapshot(template), snapshot(output)
    changed = [name for name in before if before[name] != after[name]]

    remaining = iter(p.text for p in Document(str(output)).paragraphs)
    for paragraph in Document(str(template)).paragraphs:
        if not any(text.startswith(paragraph.text) for text in remaining):
            changed.append(f"段落「{paragraph.text}」")
    if changed:
        raise BuildError(f"輸出與範本格式不一致：{changed}")


def save_reproducible(doc, path: Path) -> None:
    """固定 ZIP 時間戳，內容沒變時 git 就不會出現差異。"""

    raw = path.with_suffix(".raw")
    doc.save(str(raw))
    with zipfile.ZipFile(raw) as source, zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as target:
        for name in source.namelist():
            info = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            target.writestr(info, source.read(name))


def convert_pdf(docx: Path, work: Path) -> Path:
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if not soffice:
        raise BuildError("找不到 LibreOffice，無法輸出 PDF；請先安裝，或加上 --no-pdf。")
    if shutil.which("fc-list"):
        fonts = subprocess.run(["fc-list", ":", "family"], capture_output=True, text=True).stdout
        if CJK_FONT not in fonts and "DFKai" not in fonts:
            raise BuildError(f"系統沒有安裝{CJK_FONT}，PDF 字型會跑掉；請先安裝，或加上 --no-pdf。")
    # 獨立設定檔：使用者開著 LibreOffice 時也能轉檔。
    command = [
        soffice, f"-env:UserInstallation={(work / 'profile').as_uri()}",
        "--headless", "--convert-to", "pdf", "--outdir", str(work), str(docx),
    ]
    try:
        result = subprocess.run(command, capture_output=True, text=True, timeout=180)
    except subprocess.TimeoutExpired as error:
        raise BuildError("LibreOffice 轉檔超過 180 秒，已中止。") from error
    pdf = docx.with_suffix(".pdf")
    if result.returncode != 0 or not pdf.is_file():
        raise BuildError(f"PDF 轉檔失敗：{result.stderr.strip() or result.stdout.strip()}")
    return pdf


def build(markdown: Path, output: Path, *, pdf: bool) -> list[Path]:
    for path in (TEMPLATE, markdown):
        if not path.is_file():
            raise BuildError(f"找不到檔案：{path}")
    if output.suffix != ".docx" or output.resolve() == TEMPLATE.resolve():
        raise BuildError("輸出必須是 .docx，且不可覆寫原始範本。")
    if hashlib.sha256(TEMPLATE.read_bytes()).hexdigest() != TEMPLATE_SHA256:
        raise BuildError(
            "原始範本的內容與鎖定的版本不同。若被誤改請用 git 還原；"
            "若老師更新了範本，請確認後更新腳本的 TEMPLATE_SHA256。"
        )

    doc = Document(str(TEMPLATE))
    fill_template(doc, parse_markdown(markdown), markdown.parent)

    with tempfile.TemporaryDirectory(prefix="proposal-") as directory:
        draft = Path(directory) / output.name
        save_reproducible(doc, draft)
        verify_format(TEMPLATE, draft)
        drafts = [draft] + ([convert_pdf(draft, Path(directory))] if pdf else [])

        output.parent.mkdir(parents=True, exist_ok=True)
        results = []
        for source in drafts:
            target = output.with_suffix(source.suffix)
            staged = target.with_name(f".{target.name}.tmp")
            shutil.copyfile(source, staged)
            os.replace(staged, target)
            results.append(target)
    return results


def main() -> int:
    parser = argparse.ArgumentParser(description="由原始範本產生企劃書 docx 與 PDF。")
    parser.add_argument("--markdown", type=Path, default=MARKDOWN, help="內容來源")
    parser.add_argument("--output", type=Path, default=OUTPUT, help="輸出 docx；PDF 同名同資料夾")
    parser.add_argument("--no-pdf", action="store_true", help="只輸出 docx")
    args = parser.parse_args()
    try:
        for path in build(args.markdown, args.output, pdf=not args.no_pdf):
            print(f"已產出：{path}")
    except BuildError as error:
        print(f"錯誤：{error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
