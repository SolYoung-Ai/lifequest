import type { Config } from "tailwindcss";

/**
 * LifeX 设计令牌 —— Modern Life Simulation
 * 语义色全部走 CSS 变量（RGB 通道），由 globals.css 在深/浅主题间切换。
 * 不使用廉价渐变、重玻璃拟态、霓虹发光或像素描边；数据可读性优先。
 */
const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--bg) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        "surface-2": "rgb(var(--surface-2) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        primary: {
          DEFAULT: "rgb(var(--primary) / <alpha-value>)",
          bright: "rgb(var(--primary-bright) / <alpha-value>)",
        },
        forest: "rgb(var(--forest) / <alpha-value>)",
        sand: "rgb(var(--sand) / <alpha-value>)",
        mist: "rgb(var(--mist) / <alpha-value>)",
        gold: "rgb(var(--gold) / <alpha-value>)",
        text: "rgb(var(--text) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        "on-primary": "rgb(var(--on-primary) / <alpha-value>)",
        up: "rgb(var(--up) / <alpha-value>)",
        down: "rgb(var(--down) / <alpha-value>)",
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
        card: "20px",
        button: "12px",
      },
      boxShadow: {
        card: "0 1px 2px rgb(var(--shadow) / 0.04), 0 10px 30px -14px rgb(var(--shadow) / 0.16)",
        pop: "0 16px 44px -16px rgb(var(--shadow) / 0.26)",
      },
      maxWidth: {
        app: "1280px",
      },
      transitionTimingFunction: {
        cozy: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "pop-in": {
          from: { opacity: "0", transform: "scale(0.92)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        "float-up": {
          "0%": { opacity: "0", transform: "translateY(4px)" },
          "15%": { opacity: "1" },
          "100%": { opacity: "0", transform: "translateY(-18px)" },
        },
        "badge-glow": {
          "0%, 100%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.06)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.35s cubic-bezier(0.22, 1, 0.36, 1) both",
        "pop-in": "pop-in 0.28s cubic-bezier(0.22, 1, 0.36, 1) both",
        "float-up": "float-up 1.4s ease-out both",
        "badge-glow": "badge-glow 1.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
