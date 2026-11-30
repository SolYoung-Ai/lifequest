"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Plus, Trash2, Pencil, Search, Link2 } from "lucide-react";
import {
  GUIDE_CATEGORIES,
  GUIDE_CATEGORY_LABEL,
  GUIDE_STATUS_LABEL,
  type GuideBoardDTO,
  type GuideDTO,
} from "@/lib/guides/domain";
import { deleteGuideAction } from "@/server/guides/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { fmtDateTime } from "@/lib/format";
import { GuideEditorDialog } from "./guide-editor-dialog";

interface GuidesBoardProps {
  board: GuideBoardDTO;
}

export function GuidesBoard({ board }: GuidesBoardProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<GuideDTO | null>(null);
  const [deleting, setDeleting] = useState<GuideDTO | null>(null);
  const [deletePending, startDelete] = useTransition();

  const filtered = board.guides.filter((guide) => {
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      guide.title.toLowerCase().includes(q) ||
      (guide.scenario ?? "").toLowerCase().includes(q) ||
      guide.tags.some((t) => t.toLowerCase().includes(q));
    const matchesCategory = category === "all" || guide.category === category;
    const matchesStatus = status === "all" || guide.publishStatus === status;
    return matchesQuery && matchesCategory && matchesStatus;
  });

  const draftCount = board.guides.filter((g) => g.publishStatus === "draft").length;
  const publishedCount = board.guides.filter((g) => g.publishStatus === "published").length;

  function openCreate() {
    setEditing(null);
    setEditorOpen(true);
  }

  function openEdit(guide: GuideDTO) {
    setEditing(guide);
    setEditorOpen(true);
  }

  function confirmDelete() {
    if (!deleting) return;
    startDelete(async () => {
      const result = await deleteGuideAction(deleting.id);
      if (result.ok) {
        setDeleting(null);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-ink">人生攻略</h1>
          <p className="mt-0.5 text-xs text-muted">把踩过的坑、跑通的方法沉淀成可复用的攻略。</p>
        </div>
        <Button variant="accent" size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" /> 新建攻略
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-2xl font-semibold text-ink">{board.guides.length}</p>
          <p className="mt-0.5 text-xs text-muted">全部攻略</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-2xl font-semibold text-ink">{draftCount}</p>
          <p className="mt-0.5 text-xs text-muted">草稿</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-2xl font-semibold text-ink">{publishedCount}</p>
          <p className="mt-0.5 text-xs text-muted">已发布</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-40 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索标题、场景或标签"
            className="h-10 w-full rounded-md border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-10 rounded-md border border-line bg-surface px-3 text-sm text-ink"
        >
          <option value="all">全部分类</option>
          {GUIDE_CATEGORIES.map((value) => (
            <option key={value} value={value}>
              {GUIDE_CATEGORY_LABEL[value]}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-10 rounded-md border border-line bg-surface px-3 text-sm text-ink"
        >
          <option value="all">全部状态</option>
          <option value="draft">草稿</option>
          <option value="published">已发布</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={BookOpen} title="还没有攻略" description="写下第一条跑通的方法或经验沉淀。" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((guide) => (
            <article key={guide.id} className="flex flex-col rounded-lg border border-line bg-surface p-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold tracking-tight text-ink">{guide.title}</h3>
                <Badge tone={guide.publishStatus === "published" ? "sage" : "bluegray"}>
                  {GUIDE_STATUS_LABEL[guide.publishStatus]}
                </Badge>
              </div>
              {guide.scenario && <p className="mt-1 line-clamp-2 text-xs text-ink-soft">{guide.scenario}</p>}
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone="brown">{GUIDE_CATEGORY_LABEL[guide.category]}</Badge>
                {guide.tags.map((tag) => (
                  <Badge key={tag} tone="bluegray">
                    {tag}
                  </Badge>
                ))}
              </div>
              {guide.attachments.length > 0 && (
                <div className="mt-3 flex gap-2">
                  {guide.attachments.slice(0, 3).map((att) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={att.id} src={att.url} alt={att.caption ?? "攻略附件"} className="h-16 w-16 rounded-md object-cover" />
                  ))}
                </div>
              )}
              <div className="mt-3 flex items-center gap-3 text-[11px] text-muted">
                <span>更新于 {fmtDateTime(guide.updatedAt)}</span>
                {guide.relations.length > 0 && (
                  <span className="flex items-center gap-1">
                    <Link2 className="h-3 w-3" />
                    {guide.relations.length} 个关联
                  </span>
                )}
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => openEdit(guide)}>
                  <Pencil className="h-3.5 w-3.5" /> 编辑
                </Button>
                <Button variant="outline" size="sm" onClick={() => setDeleting(guide)}>
                  <Trash2 className="h-3.5 w-3.5" /> 删除
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <GuideEditorDialog
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        board={board}
        initial={editing}
        onSaved={() => {
          setEditorOpen(false);
          router.refresh();
        }}
      />

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4">
          <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-5 shadow-pop">
            <h3 className="text-sm font-semibold text-ink">删除攻略</h3>
            <p className="mt-1.5 text-sm text-ink-soft">即将删除「{deleting.title}」，该操作不可撤销。</p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setDeleting(null)} disabled={deletePending}>
                取消
              </Button>
              <Button variant="accent" size="sm" onClick={confirmDelete} loading={deletePending}>
                确认删除
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
