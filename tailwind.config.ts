import type { Config } from "tailwindcss";

/**
 * LIFEQUEST 设计令牌（阶段 1）
 * Minimal / Editorial / Premium / Personal / Intelligent
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "#F7F6F2",
        surface: "#FFFFFF",
        ink: {
          DEFAULT: "#20201E",
          soft: "#3A3A37",
        },
        muted: "#858585",
        line: "#E6E3DB",
        accent: {
          DEFAULT: "#D97736",
          soft: "#F3E2D5",
        },
        sage: "#748A72",
        bluegray: "#9AA7B0",
        brown: "#B8A48C",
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
      },
      borderRadius: {
        sm: "6px",
        md: "10px",
        lg: "14px",
        xl: "20px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(32, 32, 30, 0.05)",
        pop: "0 8px 24px rgba(32, 32, 30, 0.10)",
      },
      maxWidth: {
        app: "1200px",
      },
    },
  },
  plugins: [],
};

export default config;
