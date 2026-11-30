import { redirect } from "next/navigation";
import { getAchievementBoard, getRecentXPTransactions } from "@/server/achievements/board";
import { AchievementWall } from "@/components/features/achievements/achievement-wall";

export default async function AchievementsPage() {
  const board = await getAchievementBoard();
  if (!board) redirect("/login");
  const transactions = await getRecentXPTransactions(20);
  return <AchievementWall board={board} transactions={transactions} />;
}
