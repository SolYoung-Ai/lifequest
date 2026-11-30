import Link from "next/link";
import { ListChecks, Archive, Target, GitBranch, Plus } from "lucide-react";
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
              className="flex flex-col items-center gap-1.5 rounded-md border border-line bg-background px-3 py-4 text-center transition-colors hover:border-accent/40 hover:bg-accent-soft/40"
            >
              <entry.icon className="h-5 w-5 text-accent" />
              <span className="text-sm text-ink">{entry.label}</span>
              <Plus className="h-3 w-3 text-muted" />
            </Link>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}
