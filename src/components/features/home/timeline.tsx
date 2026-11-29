import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { previewTimeline } from "@/lib/preview";

const typeLabel: Record<string, string> = {
  quest: "任务",
  skill: "技能",
  achievement: "成就",
  archive: "存档",
};

export function Timeline() {
  return (
    <Card>
      <CardHeader title="人生时间线" subtitle="最近的成长轨迹" />
      <CardBody>
        <ol className="relative space-y-4 border-l border-line pl-4">
          {previewTimeline.map((item) => (
            <li key={item.id} className="relative">
              <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-accent" />
              <p className="text-sm text-ink">{item.event}</p>
              <p className="mt-0.5 text-xs text-muted">{item.detail}</p>
              <p className="mt-0.5 text-[11px] text-muted">
                {typeLabel[item.type]} · {item.time}
              </p>
            </li>
          ))}
        </ol>
      </CardBody>
    </Card>
  );
}
