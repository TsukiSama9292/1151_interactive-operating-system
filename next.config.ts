import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 正式版容器只帶必要檔案：pnpm build 產生 .next/standalone/server.js。
  output: "standalone",
  // Playwright 以 127.0.0.1 連 dev server；允許該 origin 的 HMR，否則用戶端無法 hydrate。
  allowedDevOrigins: ["127.0.0.1"],
  // opencv.js 的 Node 分支會 require("fs")；客戶端打包只需把 fs 標為空。
  turbopack: {
    resolveAlias: { fs: false },
  },
};

export default nextConfig;
