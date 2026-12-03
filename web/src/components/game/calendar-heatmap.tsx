import { useMemo } from "react";
import { CalendarDays } from "lucide-react";
import { EmptyGameState } from "./empty-game-state";
import { cn } from "@/lib/utils";

interface CalendarHeatmapProps {
  /** 真实发生日期（ISO），可来自任务完成、人生事件等。 */
  dates: string[];
  weeks?: number;
  className?: string;
}

function dayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** 人生日历热力图：按真实日期计数着色；无记录时展示空态。 */
export function CalendarHeatmap({ dates, weeks = 18, className }: CalendarHeatmapProps) {
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const iso of dates) {
      const key = dayKey(iso);
      if (key) map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [dates]);

  const cells = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const out: { key: string; count: number; future: boolean }[] = [];
    const total = weeks * 7;
    for (let i = total - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      out.push({ key, count: counts.get(key) ?? 0, future: false });
    }
    return out;
  }, [counts, weeks]);

  if (dates.length === 0) {
    return <EmptyGameState icon={CalendarDays} title="日历还没有记录" description="完成任务或记录人生事件后，这里会形成你的行动热力。" compact className={className} />;
  }

  const tone = (count: number) =>
    count === 0
      ? "bg-surface-2"
      : count === 1
        ? "bg-forest/30"
        : count === 2
          ? "bg-forest/60"
          : "bg-forest";

  return (
    <div className={cn("overflow-x-auto no-scrollbar", className)}>
      <div className="grid grid-rows-7 gap-1" style={{ gridAutoFlow: "column", gridTemplateRows: "repeat(7, 10px)" }}>
        {cells.map((cell) => (
          <span
            key={cell.key}
            title={`${cell.key} · ${cell.count} 项`}
            className={cn("h-2.5 w-2.5 rounded-[3px]", tone(cell.count))}
          />
        ))}
      </div>
    </div>
  );
}
