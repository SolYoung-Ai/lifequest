import { useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, BookOpen, Search } from "lucide-react";
import {
  GUIDE_CATEGORIES,
  GUIDE_CATEGORY_LABEL,
  GUIDE_STATUS_LABEL,
  type GuideDTO,
  type GuideBoardDTO,
  type GuideCategory,
} from "@/lib/guides/domain";
import { getGuideBoard, removeGuide } from "@/storage/services";
import { Button, Badge, EmptyState, Card, CardBody, Input, LoadError } from "@/components/ui";
import { GuideFormDialog } from "./guide-form-dialog";
import { fmtDate } from "@/lib/format";

export function GuidesBoard() {
  const [board, setBoard] = useState<GuideBoardDTO | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<GuideCategory | "all">("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<GuideDTO | null>(null);
  const [deleting, setDeleting] = useState<GuideDTO | null>(null);
  const [loadError, setLoadError] = useState(false);

  async function reload() {
    try {
      setBoard(await getGuideBoard());
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  const filtered = useMemo(() => {
    if (!board) return [];
    const q = query.trim().toLowerCase();
    return board.guides.filter((g) => {
      const matchCategory = category === "all" || g.category === category;
      const matchQuery =
        !q || g.title.toLowerCase().includes(q) || (g.summary ?? "").toLowerCase().includes(q) || g.tags.some((t) => t.includes(q));
      return matchCategory && matchQuery;
    });
  }, [board, query, category]);

  if (loadError) return <LoadError onRetry={reload} />;
  if (!board) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-text">人生攻略</h1>
          <p className="mt-0.5 text-xs text-muted">把踩过的坑、验证过的方法沉淀成可复用的攻略。</p>
        </div>
        <Button size="sm" onClick={() => setFormOpen(true)}>
          <Plus className="h-4 w-4" /> 新建攻略
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-52 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input className="pl-9" placeholder="搜索标题、总结或标签" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select
          className="h-10 rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
          value={category}
          onChange={(e) => setCategory(e.target.value as GuideCategory | "all")}
        >
          <option value="all">全部分类</option>
          {GUIDE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {GUIDE_CATEGORY_LABEL[c]}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={BookOpen} title="还没有攻略" description="写一篇你验证过的方法或踩坑记录，留给未来的自己。" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((g) => (
            <Card key={g.id}>
              <CardBody className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="min-w-0 text-sm font-semibold text-text">{g.title}</h4>
                  <div className="flex shrink-0 gap-1">
                    <button type="button" onClick={() => { setEditing(g); setFormOpen(true); }} aria-label="编辑" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-text">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => setDeleting(g)} aria-label="删除" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-down">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="muted">{GUIDE_CATEGORY_LABEL[g.category]}</Badge>
                  <Badge tone={g.publishStatus === "published" ? "up" : "outline"}>{GUIDE_STATUS_LABEL[g.publishStatus]}</Badge>
                </div>
                {g.summary && <p className="line-clamp-3 text-xs text-muted">{g.summary}</p>}
                <div className="flex flex-wrap gap-1.5">
                  {g.tags.map((t) => (
                    <Badge key={t} tone="outline"># {t}</Badge>
                  ))}
                </div>
                <p className="text-xs text-muted">更新于 {fmtDate(g.updatedAt)}</p>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      <GuideFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editing={editing}
        onSaved={async () => {
          setFormOpen(false);
          setEditing(null);
          await reload();
        }}
      />

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDeleting(null)} aria-hidden />
          <Card className="relative w-full max-w-md">
            <CardBody className="space-y-4">
              <h2 className="text-sm font-bold text-text">删除攻略</h2>
              <p className="text-xs text-muted">即将删除「{deleting.title}」。</p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setDeleting(null)}>
                  取消
                </Button>
                <Button
                  variant="ghost"
                  onClick={async () => {
                    await removeGuide(deleting.id);
                    setDeleting(null);
                    await reload();
                  }}
                >
                  确认删除
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
