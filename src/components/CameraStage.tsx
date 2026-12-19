"use client";

import type { CSSProperties, RefObject } from "react";
import type { VideoDeviceInfo } from "../lib/camera";

interface CameraStageProps {
  active: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  message: string;
  summary: string;
  lost: boolean;
  /** 四角取景引導（工單 13）：done 時淡出，style 對齊 contain 後的影像矩形。 */
  guide?: { text: string; done: boolean; style?: CSSProperties };
  /** 相機裝置選擇（工單 16）：授權後列出，空陣列不顯示。 */
  devices?: VideoDeviceInfo[];
  deviceId?: string | null;
  onDeviceChange?: (deviceId: string) => void;
}

// 全幅相機視圖：影片 contain 置中（深色霧面底），3D 疊合畫布蓋在上層。
// 元件只呈現；辨識、狀態機與鏡頭生命週期仍由 Game 與 camera.ts 負責。
export default function CameraStage({
  active, videoRef, canvasRef, message, summary, lost, guide, devices, deviceId, onDeviceChange,
}: CameraStageProps) {
  return (
    <section className="camera-stage" aria-label="相機畫面" hidden={!active}>
      <div className="camera-frame">
        <video ref={videoRef} playsInline muted autoPlay aria-label="相機即時畫面" />
        <canvas
          ref={canvasRef}
          className={`ar-canvas${lost ? " lost" : ""}`}
          aria-hidden="true"
        />
        <h2 className="camera-title">實體棋盤</h2>
        {guide && (
          <div className={`camera-guide${guide.done ? " is-done" : ""}`} style={guide.style}>
            <span className="camera-guide-corner tl" />
            <span className="camera-guide-corner tr" />
            <span className="camera-guide-corner bl" />
            <span className="camera-guide-corner br" />
            <p className="camera-guide-text">{guide.text}</p>
          </div>
        )}
        <div className="camera-status">
          <p className="camera-message" role="status" aria-live="polite">{message}</p>
          <p className="camera-summary">{summary}</p>
          {devices && devices.length > 0 && (
            <label className="camera-device">
              相機
              <select
                aria-label="相機"
                value={deviceId ?? devices[0].deviceId}
                onChange={(event) => onDeviceChange?.(event.target.value)}
              >
                {devices.map((device) => (
                  <option key={device.deviceId} value={device.deviceId}>{device.label}</option>
                ))}
              </select>
            </label>
          )}
          <p className="camera-privacy">畫面只在這台裝置處理，不會上傳、截圖或寫入存檔。</p>
        </div>
      </div>
    </section>
  );
}
