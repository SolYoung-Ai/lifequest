// PM2 进程配置：在境外 Linux 服务器上以 standalone 产物运行 Next.js
// 用法（服务器上）：
//   npm ci && npm run build
//   cp -r .next/standalone/* /app/lifequest
//   cp -r .next/static /app/lifequest/.next/static
//   pm2 start deploy/ecosystem.config.cjs
module.exports = {
  apps: [
    {
      name: "lifequest",
      cwd: "/app/lifequest",
      script: "server.js",
      instances: 1,
      autorestart: true,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        PORT: "3000",
        HOSTNAME: "0.0.0.0",
      },
    },
  ],
};
