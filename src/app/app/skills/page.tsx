import { redirect } from "next/navigation";
import { getSkillBoard } from "@/server/skills/board";
import { SkillTreeView } from "@/components/features/skills/skill-tree-view";

export default async function SkillsPage() {
  const board = await getSkillBoard();
  if (!board) redirect("/login");
  return <SkillTreeView board={board} />;
}
