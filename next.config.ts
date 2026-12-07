import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // opencv.js 的 Node 分支會 require("fs")；客戶端打包只需把 fs 標為空。
  turbopack: {
    resolveAlias: { fs: false },
  },
};

export default nextConfig;
