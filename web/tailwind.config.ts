import type { Config } from "tailwindcss";

/**
 * LIFEQUEST 设计令牌 —— 黑底荧光绿极简（pump 风 × 极简）。
 * 近黑底、深灰卡片、荧光绿强调、大圆角柔面、绿盈红亏。
 */
const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0d0d0f",
        surface: "#161618",
        "surface-2": "#1f1f22",
        line: "#2a2a2e",
        primary: {
          DEFAULT: "#2bd576",
          bright: "#3ddc84",
        },
        text: "#f2f2f3",
        muted: "#9a9aa0",
        up: "#2bd576",
        down: "#ef4444",
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "Inter",
          "PingFang SC",
          "Hiragino Sans GB",
          "Microsoft YaHei",
          "sans-serif",
        ],
        mono: ["ui-monospace", "SF Mono", "JetBrains Mono", "Menlo", "Consolas", "monospace"],
      },
      borderRadius: {
        card: "14px",
        button: "10px",
      },
      maxWidth: {
        app: "1200px",
      },
    },
  },
  plugins: [],
};

export default config;
