# Research & Citations — 研究與引用規範（HARD rules）

期末專題需要「實做與研究價值」；研究部分的每一句論斷都必須有可查證的
文獻支撐。本節是硬規則。

## 引用紀律

- **查證過才能寫**：標題、作者、年份、出版處、DOI 必須實際查證
  （出版社頁面、DOI 官網、Google Scholar）。查不到就不要寫；
  絕對不捏造 DOI、卷期、頁碼。
- 書目一改就要同步 `docs/research/references.bib`（BibTeX），
  正文用 (Author, Year) 對應，key 一致。
- 區分「已查證」與「待查證」：待查證的放 `docs/research/TODO-refs.md`，
  不混進正式文件。

## Zotero MCP（`http://127.0.0.1:23120/mcp`）

可用工具（26 個）：

- `search_library`（參數是 `q`／`title`／`yearRange`，不是 `query`）、
  `search_fulltext`、`semantic_search`（語意向量已建索引）、`find_similar`。
- `get_item_details`／`get_item_abstract`／`get_content`（全文）。
- `export_bibliography`（BibLaTeX/BibTeX/CSL-JSON，需 Better BibTeX）。
- `get_citation`／`list_citation_styles`（CSL 引用格式）。

連不上＝Zotero 沒開，提醒使用者啟動 Zotero 後重試，不要假裝搜尋結果。
注意：本機館藏主題若與題目無關（例如只有 LLM/Agent 論文），**改用網路搜尋**
建立文獻基礎，並註明出處。

### 寫入文獻（MCP 無新增條目工具時）

MCP 只有 `create_collection`／`add_items_to_collection`，**沒有新增條目的工具**；
新增條目走 **Zotero Connector API**（`127.0.0.1:23119`，需帶
`X-Zotero-Connector-API-Version: 3`）：

1. 書目資料先從 **OpenAlex** 依 DOI 取回（Crossref 易限流 429；C&E 的
   source id 是 `S4210172634`、ISSN `0360-1315`）。
2. `POST http://127.0.0.1:23119/connector/saveItems`，payload：
   `{ url, items: [{ itemType, title, creators, publicationTitle, volume,
   pages, date, DOI, abstractNote, tags }] }`，成功回 `201`。
3. 用 `search_library`（`q` 傳 DOI）取回 itemKey。
4. `add_items_to_collection` 歸檔 → `get_collection_items` 驗證筆數。

注意：`create_collection` 等寫入操作需先在 Zotero 外掛開啟
**Write Operations**（Tools → Add-ons → Zotero MCP Plugin → Preferences）；
被擋時提示使用者開啟，不要改用其他方式繞過。Connector 無建分類端點
（探測 `/connector/createCollection` 等皆 404），分類只能靠 MCP。

## 研究文件位置

| 檔案 | 內容 |
|---|---|
| `docs/research/literature-review.md` | 文獻回顧（分主題）＋研究缺口 |
| `docs/research/research-design.md` | RQ、假設、設計、測量工具、分析方法 |
| `docs/research/annotated-bibliography.md` | 逐筆註解書目 |
| `docs/research/references.bib` | BibTeX |

## 與實作的連結

- 研究設計決定的題目／量表構面，若未來採用才落到 `src/data/`；
  本 PoC 不執行量表，不做「文件寫一套、系統做一套」。
- 引用的學習理論（遊戲式學習、AR 教育成效）要在 `docs/gameplay/`
  標註對應的遊戲機制，讓文獻與設計互相印證。
