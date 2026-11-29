import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "LIFEQUEST — Personal Life Operating System",
    template: "%s · LIFEQUEST",
  },
  description: "认识自己、规划人生、发展技能、完成挑战、记录经历并积累人生经验的个人操作系统。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-background text-ink">{children}</body>
    </html>
  );
}
