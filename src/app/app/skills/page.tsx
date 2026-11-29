import { GitBranch } from "lucide-react";
import { ModulePage } from "@/components/layout/module-page";

export default function SkillsPage() {
  return <ModulePage icon={GitBranch} title="技能树" description="技能节点、等级、经验与前置协同关系。" />;
}
