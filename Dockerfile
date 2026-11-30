# LIFEQUEST 境外服务器 / 容器部署镜像
# 多阶段构建：依赖 → 构建 → 运行 standalone 产物
# 运行时通过环境变量注入 Supabase 配置，密钥不进镜像。

# ---- 依赖安装 ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# 用 npm install：lockfile 仅记录了 macOS 平台的 sharp 可选二进制，
# npm ci 在 Linux 上会因缺 @img/sharp-linuxmusl-x64 等可选包而严格报错。
RUN npm install

# ---- 构建 ----
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---- 运行镜像 ----
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# standalone 产物
COPY --from=build /app/.next/standalone ./
# 静态资源与公开目录（standalone 不会自动带上）
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public

EXPOSE 3000
CMD ["node", "server.js"]
