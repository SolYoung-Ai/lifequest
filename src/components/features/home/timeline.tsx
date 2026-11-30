import { Archive } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { fmtDateTime } from "@/lib/format";
import type { HomeEvent } from "@/server/home/load";

const entryTypeLabel: Record<string, string> = {
  journal: "日记",
  event: "事件",
  experience: "经历",
  lesson: "复盘",
};

interface TimelineProps {
  events: HomeEvent[];
}

export function Timeline({ events }: TimelineProps) {
  return (
    <Card>
      <CardHeader title="最近人生事件" subtitle="日记、经历、事件与复盘" />
      <CardBody>
        {events.length === 0 ? (
          <EmptyState icon={Archive} title="还没有人生记录" description="在人生存档里写下第一条记录。" />
        ) : (
          <ol className="relative space-y-4 border-l border-line pl-4">
            {events.map((item) => (
              <li key={item.id} className="relative">
                <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 border-2 border-ink bg-accent" />
                <p className="text-sm text-ink">{item.title}</p>
                {item.reflection && <p className="mt-0.5 text-xs text-muted">{item.reflection}</p>}
                <p className="mt-0.5 text-[11px] text-muted">
                  {entryTypeLabel[item.entryType] ?? item.entryType}
                  {item.mood ? ` · 心情 ${item.mood}` : ""} · {fmtDateTime(item.occurredAt)}
                </p>
              </li>
            ))}
          </ol>
        )}
      </CardBody>
    </Card>
  );
}
