import Link from "next/link";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { previewSkills } from "@/lib/preview";

export function SkillGrowth() {
  return (
    <Card>
      <CardHeader title="技能成长" subtitle="近期经验进展" action={<Link href="/app/skills" className="text-xs text-accent hover:underline">技能树</Link>} />
      <CardBody className="space-y-4">
        {previewSkills.map((skill) => (
          <div key={skill.name}>
            <div className="mb-1.5 flex items-center justify-between text-sm">
              <span className="text-ink">{skill.name}</span>
              <span className="text-xs text-muted">Lv.{skill.level} · {skill.mastery}</span>
            </div>
            <Progress value={skill.progress} tone="sage" size="sm" />
          </div>
        ))}
      </CardBody>
    </Card>
  );
}
