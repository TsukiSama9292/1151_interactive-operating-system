import type { Metadata } from "next";
import Link from "next/link";
import GpuSheet from "../../components/GpuSheet";
import PieceNet from "../../components/PieceNet";
import PrintButton from "../../components/PrintButton";
import { arucoMarkers, config } from "../../lib/data";
import { PIECE_SPECS } from "../../lib/player-piece";
import {
  BOARD_CELL_PITCH_MM,
  BOARD_TILE_MM,
  GPU_CHIP_MM,
  GPU_SHEET_COLUMNS,
  GPU_SHEET_COUNT,
  GPU_SHEET_HEIGHT_MM,
  GPU_SHEET_ROWS,
  GPU_SHEET_WIDTH_MM,
  PIECE_EDGE_MM,
  PIECE_NET_HEIGHT_MM,
  PIECE_NET_WIDTH_MM,
  PIECE_TAB_MM,
} from "../../lib/printables";

export const metadata: Metadata = {
  title: "列印素材｜大富翁 AI 通識教育",
  description: "玩家代表物展開圖與 GPU 紙片整版：A4 可直接列印、剪下組裝。",
};

// 列印素材頁：四張代表物展開圖（ArUco 10–13）＋ 30 張 GPU 紙片整版。
// 尺寸依 50cm 棋盤（990 單位、格距 65.7mm、格面 62.6mm）定案；只依賴 data 與 printables 常數。
export default function PrintPage() {
  return (
    <main className="print-page">
      <header className="print-header">
        <div>
          <h1>列印素材</h1>
          <p>
            把這一局的實體配件一次印齊：四顆玩家代表物方塊，加上全場共用的 {GPU_SHEET_COUNT} 張 GPU 紙片。
            請用 A4、180–200 g/m² 卡紙，列印時選「實際大小（100%）」，不要勾選「符合頁面」。
          </p>
        </div>
        <div className="print-actions no-print">
          <Link className="btn ghost" href="/">回到遊戲</Link>
          <PrintButton />
        </div>
      </header>

      <dl className="print-specs" aria-label="實體尺寸">
        <div>
          <dt>代表物方塊</dt>
          <dd>{PIECE_EDGE_MM} mm 立方體</dd>
        </div>
        <div>
          <dt>展開圖（含黏合舌）</dt>
          <dd>{PIECE_NET_WIDTH_MM} × {PIECE_NET_HEIGHT_MM} mm</dd>
        </div>
        <div>
          <dt>GPU 紙片</dt>
          <dd>{GPU_CHIP_MM} × {GPU_CHIP_MM} mm</dd>
        </div>
        <div>
          <dt>GPU 整版</dt>
          <dd>
            {GPU_SHEET_COLUMNS}×{GPU_SHEET_ROWS}＝{GPU_SHEET_COUNT} 張（{GPU_SHEET_WIDTH_MM} × {GPU_SHEET_HEIGHT_MM} mm）
          </dd>
        </div>
        <div>
          <dt>棋盤格距</dt>
          <dd>約 {BOARD_CELL_PITCH_MM} mm（格面 {BOARD_TILE_MM} mm），方塊可站穩在格內</dd>
        </div>
      </dl>

      <section className="print-section" aria-labelledby="piece-nets-title">
        <h2 id="piece-nets-title">玩家代表物展開圖（4 張）</h2>
        <p>
          沿實線剪下、沿虛線摺起，黏合舌塗膠收成方塊；每張展開圖各佔一頁。
          頂面 ArUco {arucoMarkers.players.join("、")} 對應玩家 1–4，頂面保持平整、不反光，相機才辨識得穩。
        </p>
        <ul className="print-sheet-grid">
          {PIECE_SPECS.map((spec) => {
            const markerId = arucoMarkers.players[spec.index];
            return (
              <li className="print-sheet" key={spec.number}>
                <h3>玩家 {spec.number}・{spec.colorLabel}</h3>
                <p>頂面 ArUco {markerId}；黏合舌 {PIECE_TAB_MM} mm。</p>
                <PieceNet spec={spec} />
              </li>
            );
          })}
        </ul>
      </section>

      <section className="print-section" aria-labelledby="gpu-sheet-title">
        <h2 id="gpu-sheet-title">GPU 紙片整版（{GPU_SHEET_COUNT} 張）</h2>
        <p>
          A4 一版 {GPU_SHEET_COLUMNS}×{GPU_SHEET_ROWS}，每張 {GPU_CHIP_MM} mm 見方，1 張 = 1 GPU；
          全場共 {config.gpuTotal} 張，與銀行制總量一致。沿虛線剪下，建議護貝後重複使用。
        </p>
        <div className="print-sheet print-sheet--gpu">
          <h3>GPU 紙片</h3>
          <GpuSheet />
        </div>
      </section>
    </main>
  );
}
