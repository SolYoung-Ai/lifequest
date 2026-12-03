import { Coins, Sparkles, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

export interface RewardToast {
  id: string;
  kind: "xp" | "gold" | "achievement";
  label: string;
  delta?: number;
}

const kindIcon = {
  xp: Zap,
  gold: Coins,
  achievement: Sparkles,
};

const kindText = {
  xp: "text-up",
  gold: "text-gold",
  achievement: "text-primary",
};

/** 奖励浮动提示：EXP / GOLD / 成就；自动上浮淡出，受 reduced-motion 约束。 */
export function GameRewardToast({ toasts }: { toasts: RewardToast[] }) {
  if (toasts.length === 0) return null;
  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[60] flex flex-col items-end gap-2">
      {toasts.map((toast) => {
        const Icon = kindIcon[toast.kind];
        return (
          <div
            key={toast.id}
            className="flex animate-float-up items-center gap-2 rounded-card border border-line bg-surface px-3.5 py-2.5 shadow-pop"
          >
            <Icon className={cn("h-4 w-4", kindText[toast.kind])} />
            <span className="text-sm font-medium text-text">{toast.label}</span>
            {typeof toast.delta === "number" && (
              <span className={cn("num text-sm font-bold", kindText[toast.kind])}>+{toast.delta}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
