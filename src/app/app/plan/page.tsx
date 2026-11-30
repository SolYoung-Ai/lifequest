import { redirect } from "next/navigation";
import { getGoalBoard } from "@/server/plan/board";
import { PlanBoard } from "@/components/features/plan/plan-board";

export default async function PlanPage() {
  const board = await getGoalBoard();
  if (!board) redirect("/login");
  return <PlanBoard board={board} />;
}
