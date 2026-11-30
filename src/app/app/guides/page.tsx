import { redirect } from "next/navigation";
import { getGuideBoard } from "@/server/guides/board";
import { GuidesBoard } from "@/components/features/guides/guides-board";

export default async function GuidesPage() {
  const board = await getGuideBoard();
  if (!board) redirect("/login");
  return <GuidesBoard board={board} />;
}
