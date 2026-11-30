import type { Config } from "tailwindcss";

/**
 * LIFEQUEST 设计令牌 —— 像素游戏风（Pixel RPG）
 * 配色限定：黑 / 白 / 橙。硬边边框、块状投影、等宽数字 HUD。
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // 纸面底色（暖白）
        background: "#ECE7DA",
        // 面板底（白）
        surface: "#FFFDF7",
        ink: {
          DEFAULT: "#171512",
          soft: "#3B372F",
        },
        muted: "#7A7263",
        // 描边统一用近黑实线
        line: "#171512",
        accent: {
          DEFAULT: "#F4731C",
          soft: "#FFE3CC",
        },
        // 旧有语义色收敛到黑白橙体系内（灰阶 / 暖灰），避免杂色
        sage: "#55503F",
        bluegray: "#6B6557",
        brown: "#8A7C64",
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
        mono: [
          "ui-monospace",
          "SF Mono",
          "JetBrains Mono",
          "Menlo",
          "Consolas",
          "monospace",
        ],
      },
      borderRadius: {
        sm: "2px",
        md: "3px",
        lg: "4px",
        xl: "6px",
      },
      boxShadow: {
        sm: "2px 2px 0 #171512",
        card: "3px 3px 0 #171512",
        pop: "6px 6px 0 #171512",
      },
      maxWidth: {
        app: "1200px",
      },
    },
  },
  plugins: [],
};

export default config;
