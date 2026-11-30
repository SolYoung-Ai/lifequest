import { redirect } from "next/navigation";
import { getArchiveBoard } from "@/server/archive/board";
import { ArchiveTimeline } from "@/components/features/archive/archive-timeline";

export default async function ArchivePage() {
  const board = await getArchiveBoard();
  if (!board) redirect("/login");
  return <ArchiveTimeline board={board} />;
}
