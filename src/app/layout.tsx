import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "大富翁 AI 通識教育",
  description: "AR ＋ 實體桌遊的 AI 通識教材（Next.js 版）",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  );
}
