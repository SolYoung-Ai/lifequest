import { redirect } from "next/navigation";
import { getQuestBoard } from "@/server/quests/board";
import { QuestBoard } from "@/components/features/quests/quest-board";

export default async function QuestsPage() {
  const board = await getQuestBoard();
  if (!board) redirect("/login");
  return <QuestBoard board={board} />;
}
