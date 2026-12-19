// Vitest：AR 簡化疊合規格（工單 05）：光環 + GPU 牌 + 當前玩家提示，無算力站模型
import { test } from "vitest";
import assert from "node:assert/strict";
import { createProjector, mapImageToDisplay } from "../lib/ar-render";
import { hologramSpec, simplifiedOverlaySpecs, tileFrameSpecs, tileIndicatorSpecs, effectSpec } from "../lib/ar-content";
import { board, fixture, vision as refs } from "../lib/data";
const project = createProjector(fixture.boardCorners, refs);

const state = {
  turnIndex: 1,
  players: [
    { id: "p1", name: "玩家 1", gpu: 5, position: 17 },
    { id: "p2", name: "玩家 2", gpu: 2, position: 9 },
    { id: "p3", name: "玩家 3", gpu: 4, position: 2 },
  ],
};

test("簡化疊合：光環在當前玩家格、GPU 牌含數字、提示含玩家名", () => {
  const before = JSON.stringify(state);
  const overlay = simplifiedOverlaySpecs(state, board, project, refs);
  assert.equal(overlay.halo?.tile, 9);
  assert.equal(overlay.halo?.kind, "quiz");
  assert.equal(overlay.turnHint?.label, "玩家 2 的回合");
  assert.equal(overlay.gpuCards.length, 3);
  assert.deepEqual(overlay.gpuCards.map((c: any) => [c.playerId, c.gpu]), [["p1", 5], ["p2", 2], ["p3", 4]]);
  assert.ok(overlay.gpuCards.every((c: any) => c.label.includes("GPU") && c.position.length === 2));
  assert.equal(JSON.stringify(state), before, "不得修改輸入");
});

test("無投影或無狀態時回空規格（降級不拋例外）", () => {
  assert.deepEqual(simplifiedOverlaySpecs(state, board, null, refs), { halo: null, gpuCards: [], turnHint: null });
  assert.deepEqual(simplifiedOverlaySpecs(null, board, project, refs), { halo: null, gpuCards: [], turnHint: null });
  // 越界／缺值狀態不得拋例外（AR 更新路徑無 try/catch，必須降級）
  const bads = [
    { turnIndex: 99, players: state.players },
    { turnIndex: -1, players: state.players },
    { turnIndex: 0, players: [] },
    { turnIndex: 0 },
    { turnIndex: 0, players: [{ id: "p1" }] },
    { turnIndex: 0, players: [{ id: "p1", name: "A", gpu: 3, position: 0 }, { id: "p2" }] },
  ];
  for (const bad of bads) {
    assert.doesNotThrow(() => simplifiedOverlaySpecs(bad, board, project, refs));
  }
  const mixed = simplifiedOverlaySpecs(bads[bads.length - 1] as any, board, project, refs);
  assert.equal(mixed.gpuCards.length, 1, "缺 position 的玩家應被略過");
  assert.equal(mixed.gpuCards[0].label, "A 3 GPU");
});

test("格位型別指示：20 格各有可辨識型別（同時有圖示與文字標籤）", () => {
  const specs = tileIndicatorSpecs(board, project, refs);
  assert.equal(specs.length, 20);
  for (const spec of specs) {
    assert.ok(spec.icon, `格位 ${spec.tile} 缺圖示`);
    assert.ok(spec.label, `格位 ${spec.tile} 缺文字標籤`);
    assert.equal(spec.kind, board.tiles[spec.tile].type);
  }
});

test("透視格框：20 格各有四角、型別正確，contain 視窗下角點落在顯示盒內", () => {
  const frames = tileFrameSpecs(board, project, refs);
  assert.equal(frames.length, 20);
  for (const frame of frames) {
    assert.equal(frame.kind, board.tiles[frame.tile].type);
    assert.equal(frame.corners.length, 4);
    for (const corner of frame.corners) {
      assert.ok(corner && corner.every(Number.isFinite), `格 ${frame.tile} 角點有限`);
    }
  }
  const viewport = { srcWidth: 1280, srcHeight: 1040, width: 1600, height: 1000 };
  const contained = tileFrameSpecs(board, project, refs, viewport);
  for (const frame of contained) {
    for (const [x, y] of frame.corners) {
      assert.ok(x >= -1 && x <= viewport.width + 1 && y >= -1 && y <= viewport.height + 1, `格 ${frame.tile} 角點在顯示盒內`);
    }
  }
  // 1024×768 顯示盒＋16:9 相機：contain 後四角 ArUco 中心仍在畫面內不被裁。
  const small = { srcWidth: 1920, srcHeight: 1080, width: 1024, height: 768 };
  assert.ok(project, "投影器必須成功建立");
  for (const [bx, by] of refs.cornerReference as number[][]) {
    const projected = project!(bx, by);
    assert.ok(projected, "角標投影成功");
    const [x, y] = mapImageToDisplay(projected, small);
    assert.ok(x >= 0 && x <= small.width && y >= 0 && y <= small.height, "角標在顯示盒內");
  }
  assert.deepEqual(tileFrameSpecs(board, null, refs), [], "無投影回空陣列不拋例外");
});

test("當前格全息：只給當前格一筆，含型別、圖示、格名與錨點，尺寸有界", () => {
  const before = JSON.stringify(state);
  const spec = hologramSpec(state, board, project, refs);
  assert.equal(JSON.stringify(state), before, "不得修改輸入");
  assert.ok(spec, "有投影與狀態時應有全息");
  assert.equal(spec.tile, 9);
  assert.equal(spec.kind, "quiz");
  assert.ok(spec.icon && spec.label.includes("題目"), "圖示＋文字可辨主題");
  assert.ok(spec.position.every(Number.isFinite));
  assert.ok(spec.size > 0 && spec.size <= refs.cell, "全息尺寸不超過一格");
  const indicator = tileIndicatorSpecs(board, project, refs).find((s: any) => s.tile === 9);
  assert.deepEqual(spec.position, indicator?.position, "錨定在該格中央");
});

test("全息降級：無投影／無狀態回 null（渲染層退回光環徽章），減少動態時 animated=false", () => {
  assert.equal(hologramSpec(state, board, null, refs), null);
  assert.equal(hologramSpec(null, board, project, refs), null);
  assert.equal(hologramSpec({ turnIndex: 99, players: state.players }, board, project, refs), null);
  assert.equal(hologramSpec(state, board, project, refs, null, { reducedMotion: true })?.animated, false);
  assert.equal(hologramSpec(state, board, project, refs)?.animated, true);
});

test("答題／抽卡特效：動畫可跳過，減少動態效果時直接切換狀態", () => {
  const correct = effectSpec("quizCorrect", { reducedMotion: false });
  const wrong = effectSpec("quizWrong", { reducedMotion: false });
  const card = effectSpec("card", { reducedMotion: false });
  assert.equal(correct.animated, true);
  assert.equal(wrong.animated, true);
  assert.equal(card.animated, true);
  assert.notEqual(correct.icon, wrong.icon, "答對答錯不能只靠顏色");
  assert.equal(effectSpec("quizCorrect", { reducedMotion: true }).animated, false);
  assert.equal(effectSpec("card", { reducedMotion: true }).animated, false);
  assert.ok(correct.icon && correct.label && card.icon && card.label, "特效需有圖示與文字");
});

test("特效規格不包含阻塞旗標（不中斷狀態機）", () => {
  for (const kind of ["quizCorrect", "quizWrong", "card"]) {
    const spec = effectSpec(kind, { reducedMotion: false });
    assert.equal("blocking" in spec, false);
    assert.ok(typeof spec.duration === "number" && spec.duration > 0);
  }
});
