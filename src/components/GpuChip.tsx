// GPU 晶片圖示：與實體紙片同形；顏色由 CSS token 決定，元件不寫死色碼。
export default function GpuChip() {
  return (
    <svg className="gpu-chip" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <rect x="3.5" y="3.5" width="9" height="9" rx="1" />
      <path d="M5.5 1.5v2M8 1.5v2M10.5 1.5v2M5.5 12.5v2M8 12.5v2M10.5 12.5v2M1.5 5.5h2M1.5 8h2M1.5 10.5h2M12.5 5.5h2M12.5 8h2M12.5 10.5h2" />
    </svg>
  );
}
