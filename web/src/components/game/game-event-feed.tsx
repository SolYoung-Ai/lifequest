import { Zap } from "lucide-react";
import { fmtDateTime } from "@/lib/format";
import { EmptyGameState } from "./empty-game-state";
import { cn } from "@/lib/utils";

export interface GameFeedItem {
  id: string;
  title: string;
  meta?: string | null;
  tone?: "up" | "gold" | "muted";
  occurredAt: string;
}

const toneDot: Record<NonNullable<GameFeedItem["tone"]>, string> = {
  up: "bg-up",
  gold: "bg-gold",
  muted: "bg-muted",
};

interface GameEventFeedProps {
  items: GameFeedItem[];
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
}

/** 游戏动态流：经验、成就、物品、事件等系统侧动态按时间倒序展示。 */
export function GameEventFeed({ items, emptyTitle = "还没有动态", emptyDescription = "完成任务、解锁成就后，这里会记录你的成长轨迹。", className }: GameEventFeedProps) {
  if (items.length === 0) {
    return <EmptyGameState icon={Zap} title={emptyTitle} description={emptyDescription} compact className={className} />;
  }

  return (
    <ul className={cn("space-y-3", className)}>
      {items.map((item) => (
        <li key={item.id} className="flex items-start gap-3">
          <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", toneDot[item.tone ?? "muted"])} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-text">{item.title}</p>
            {item.meta && <p className="truncate text-xs text-muted">{item.meta}</p>}
          </div>
          <span className="num shrink-0 text-[11px] text-muted">{fmtDateTime(item.occurredAt)}</span>
        </li>
      ))}
    </ul>
  );
}
