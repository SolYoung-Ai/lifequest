import { useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Archive } from "lucide-react";
import {
  EVENT_TYPES,
  EVENT_TYPE_LABEL,
  type ArchiveEventDTO,
  type ArchiveBoardDTO,
  type EventType,
} from "@/lib/archive/domain";
import { getArchiveBoard, removeEvent } from "@/storage/services";
import { Button, Badge, EmptyState, Card, CardBody, Dialog, LoadError } from "@/components/ui";
import { EventFormDialog } from "./event-form-dialog";
import { fmtDate } from "@/lib/format";

export function ArchiveBoard() {
  const [board, setBoard] = useState<ArchiveBoardDTO | null>(null);
  const [filter, setFilter] = useState<EventType | "all">("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ArchiveEventDTO | null>(null);
  const [deleting, setDeleting] = useState<ArchiveEventDTO | null>(null);
  const [loadError, setLoadError] = useState(false);

  async function reload() {
    try {
      setBoard(await getArchiveBoard());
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
    return filter === "all" ? board.events : board.events.filter((e) => e.entryType === filter);
  }, [board, filter]);

  if (loadError) return <LoadError onRetry={reload} />;
  if (!board) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-text">人生存档</h1>
          <p className="mt-0.5 text-xs text-muted">按时间线记录重要经历、复盘与感悟。</p>
        </div>
        <Button size="sm" onClick={() => setFormOpen(true)}>
          <Plus className="h-4 w-4" /> 记录事件
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <FilterTab active={filter === "all"} onClick={() => setFilter("all")} label="全部" />
        {EVENT_TYPES.map((t) => (
          <FilterTab key={t} active={filter === t} onClick={() => setFilter(t)} label={EVENT_TYPE_LABEL[t]} />
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Archive} title="还没有存档" description="记录一次重要经历、复盘或感悟，沉淀成你的人生档案。" />
      ) : (
        <div className="relative space-y-4 before:absolute before:left-[7px] before:top-2 before:h-full before:w-px before:bg-line">
          {filtered.map((e) => (
            <div key={e.id} className="relative pl-8">
              <span className="absolute left-0 top-2 h-4 w-4 rounded-full border-2 border-primary bg-bg" />
              <Card>
                <CardBody className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-semibold text-text">{e.title}</h4>
                        <Badge tone="primary">{EVENT_TYPE_LABEL[e.entryType]}</Badge>
                        <span className="text-xs text-muted">{fmtDate(e.occurredAt)}</span>
                      </div>
                      {e.reflection && <p className="text-xs text-muted">{e.reflection}</p>}
                      {e.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {e.tags.map((t) => (
                            <Badge key={t} tone="outline"># {t}</Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button type="button" onClick={() => { setEditing(e); setFormOpen(true); }} aria-label="编辑" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-text">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => setDeleting(e)} aria-label="删除" className="rounded-button p-1.5 text-muted hover:bg-surface-2 hover:text-down">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </CardBody>
              </Card>
            </div>
          ))}
        </div>
      )}

      <EventFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editing={editing}
        onSaved={async () => {
          setFormOpen(false);
          setEditing(null);
          await reload();
        }}
      />

      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="删除存档"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              取消
            </Button>
            <Button
              variant="ghost"
              onClick={async () => {
                if (deleting) await removeEvent(deleting.id);
                setDeleting(null);
                await reload();
              }}
            >
              确认删除
            </Button>
          </>
        }
      >
        {deleting && <p className="text-sm text-text">即将删除「{deleting.title}」。</p>}
      </Dialog>
    </div>
  );
}

function FilterTab({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "rounded-full border px-3 py-1.5 text-xs transition-colors " +
        (active ? "border-primary bg-primary text-on-primary" : "border-line bg-surface text-muted hover:text-text")
      }
    >
      {label}
    </button>
  );
}
