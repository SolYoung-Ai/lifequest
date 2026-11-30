import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 独立部署产物：可在境外服务器 / 托管平台以 Node 进程方式运行（SSR + Server Actions）
  output: "standalone",
};

export default nextConfig;
