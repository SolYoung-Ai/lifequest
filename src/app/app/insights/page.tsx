import { redirect } from "next/navigation";
import { getInsightsBoard } from "@/server/insights/board";
import { InsightsBoard } from "@/components/features/insights/insights-board";

export default async function InsightsPage() {
  const board = await getInsightsBoard();
  if (!board) redirect("/login");
  return <InsightsBoard board={board} />;
}
