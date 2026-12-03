import { Coins } from "lucide-react";
import { cn } from "@/lib/utils";

interface GoldBalanceProps {
  /** null 表示钱包模块尚未启用；不要传入虚构余额。 */
  amount: number | null;
  className?: string;
  size?: "sm" | "md";
}

/** 金币余额：仅展示真实余额；未启用时给出克制占位。 */
export function GoldBalance({ amount, className, size = "md" }: GoldBalanceProps) {
  if (amount === null) {
    return (
      <div className={cn("flex items-center gap-2 text-muted", className)}>
        <Coins className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
        <span className={size === "sm" ? "text-xs" : "text-sm"}>钱包未启用</span>
      </div>
    );
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Coins className={cn("text-gold", size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4")} />
      <span className={cn("num font-bold text-text", size === "sm" ? "text-xs" : "text-base")}>
        {amount.toLocaleString("zh-CN")}
      </span>
      <span className="text-xs text-muted">GOLD</span>
    </div>
  );
}
