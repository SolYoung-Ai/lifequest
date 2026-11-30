import Link from "next/link";
import { GitBranch } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { HomeSkill } from "@/server/home/load";

const masteryLabel: Record<string, string> = {
  novice: "入门",
  beginner: "进阶",
  proficient: "熟练",
  expert: "精通",
  master: "大师",
};

interface SkillGrowthProps {
  skills: HomeSkill[];
}

export function SkillGrowth({ skills }: SkillGrowthProps) {
  return (
    <Card>
      <CardHeader
        title="技能成长"
        subtitle="等级、经验与掌握程度"
        action={<Link href="/app/skills" className="text-xs text-accent hover:underline">技能树</Link>}
      />
      <CardBody className="space-y-4">
        {skills.length === 0 ? (
          <EmptyState icon={GitBranch} title="还没有技能" description="在技能模块建立你的能力清单。" />
        ) : (
          skills.map((skill) => (
            <div key={skill.id} className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-ink">{skill.name}</p>
                {skill.category && <p className="mt-0.5 text-xs text-muted">{skill.category}</p>}
              </div>
              <span className="text-xs text-muted">{skill.xp} XP</span>
              <span className="text-xs text-muted">Lv.{skill.level}</span>
              <span className="text-xs text-muted">{masteryLabel[skill.mastery] ?? skill.mastery}</span>
            </div>
          ))
        )}
      </CardBody>
    </Card>
  );
}
