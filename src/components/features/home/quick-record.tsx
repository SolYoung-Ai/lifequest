import Link from "next/link";
import { ListChecks, Archive, Target, GitBranch } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

const ENTRIES = [
  { href: "/app/quests", label: "记录任务", icon: ListChecks },
  { href: "/app/archive", label: "记录事件", icon: Archive },
  { href: "/app/plan", label: "规划目标", icon: Target },
  { href: "/app/skills", label: "提升技能", icon: GitBranch },
];

export function QuickRecord() {
  return (
    <Card>
      <CardHeader title="快捷记录" subtitle="一键进入对应模块" />
      <CardBody>
        <div className="grid grid-cols-2 gap-3">
          {ENTRIES.map((entry) => (
            <Link
              key={entry.href}
              href={entry.href}
              className="flex flex-col items-center gap-1.5 rounded-sm border-2 border-ink bg-background px-3 py-4 text-center transition-all hover:-translate-y-0.5 hover:border-accent hover:bg-accent-soft active:translate-y-0"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-sm border-2 border-ink bg-surface">
                <entry.icon className="h-5 w-5 text-accent" />
              </span>
              <span className="text-sm font-semibold text-ink">{entry.label}</span>
            </Link>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}
