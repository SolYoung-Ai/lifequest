"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, Plus, Pencil, Trash2, Search, Link2 } from "lucide-react";
import {
  EVENT_TYPES,
  EVENT_TYPE_LABEL,
  type ArchiveBoardDTO,
  type ArchiveEventDTO,
} from "@/lib/archive/domain";
import { deleteEventAction } from "@/server/archive/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { fmtDateTime } from "@/lib/format";
import { EventEditorDialog } from "./event-editor-dialog";

interface ArchiveTimelineProps {
  board: ArchiveBoardDTO;
}

export function ArchiveTimeline({ board }: ArchiveTimelineProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("all");
  const [month, setMonth] = useState("all");
  const [type, setType] = useState("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<ArchiveEventDTO | null>(null);
  const [deleting, setDeleting] = useState<ArchiveEventDTO | null>(null);
  const [deletePending, startDelete] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return board.events.filter((event) => {
      const matchesQuery =
        !q ||
        event.title.toLowerCase().includes(q) ||
        (event.reflection ?? "").toLowerCase().includes(q) ||
        event.tags.some((t) => t.toLowerCase().includes(q));
      const date = new Date(event.occurredAt);
      const matchesYear = year === "all" || String(date.getFullYear()) === year;
      const matchesMonth = month === "all" || String(date.getMonth() + 1).padStart(2, "0") === month;
      const matchesType = type === "all" || event.entryType === type;
      return matchesQuery && matchesYear && matchesMonth && matchesType;
    });
  }, [board.events, query, year, month, type]);

  const years = useMemo(
    () => [...new Set(board.events.map((e) => String(new Date(e.occurredAt).getFullYear())))].sort().reverse(),
    [board.events],
  );
  const months = useMemo(
    () =>
      [...new Set(board.events.map((e) => String(new Date(e.occurredAt).getMonth() + 1).padStart(2, "0")))]
        .sort(),
    [board.events],
  );

  const grouped = useMemo(() => {
    const byYear = new Map<string, Map<string, ArchiveEventDTO[]>>();
    for (const event of filtered) {
      const date = new Date(event.occurredAt);
      const y = String(date.getFullYear());
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const yearMap = byYear.get(y) ?? new Map<string, ArchiveEventDTO[]>();
      const list = yearMap.get(m) ?? [];
      list.push(event);
      yearMap.set(m, list);
      byYear.set(y, yearMap);
    }
    return byYear;
  }, [filtered]);

  function openCreate() {
    setEditing(null);
    setEditorOpen(true);
  }

  function openEdit(event: ArchiveEventDTO) {
    setEditing(event);
    setEditorOpen(true);
  }

  function confirmDelete() {
    if (!deleting) return;
    startDelete(async () => {
      const result = await deleteEventAction(deleting.id);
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
          <h1 className="text-lg font-semibold tracking-tight text-ink">人生存档</h1>
          <p className="mt-0.5 text-xs text-muted">按时间线沉淀重要经历、事件、日记与复盘。</p>
        </div>
        <Button variant="accent" size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" /> 记录事件
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-40 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索标题、记录或标签"
            className="h-10 w-full rounded-md border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
          />
        </div>
        <select value={year} onChange={(e) => setYear(e.target.value)} className="h-10 rounded-md border border-line bg-surface px-3 text-sm text-ink">
          <option value="all">全部年份</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y} 年
            </option>
          ))}
        </select>
        <select value={month} onChange={(e) => setMonth(e.target.value)} className="h-10 rounded-md border border-line bg-surface px-3 text-sm text-ink">
          <option value="all">全部月份</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {Number(m)} 月
            </option>
          ))}
        </select>
        <select value={type} onChange={(e) => setType(e.target.value)} className="h-10 rounded-md border border-line bg-surface px-3 text-sm text-ink">
          <option value="all">全部类型</option>
          {EVENT_TYPES.map((value) => (
            <option key={value} value={value}>
              {EVENT_TYPE_LABEL[value]}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Archive} title="还没有存档记录" description="记录第一段经历或复盘，时间线会按年月归拢展示。" />
      ) : (
        <div className="space-y-8">
          {[...grouped.entries()].map(([yearLabel, monthMap]) => (
            <section key={yearLabel}>
              <h2 className="mb-3 text-sm font-semibold text-ink">{yearLabel} 年</h2>
              <div className="space-y-5">
                {[...monthMap.entries()].map(([monthLabel, events]) => (
                  <div key={monthLabel}>
                    <p className="mb-2 text-xs text-muted">{Number(monthLabel)} 月</p>
                    <ol className="relative space-y-4 border-l border-line pl-4">
                      {events.map((event) => (
                        <li key={event.id} className="relative">
                          <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 border-2 border-ink bg-accent" />
                          <div className="rounded-lg border border-line bg-surface p-4">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-sm font-semibold tracking-tight text-ink">{event.title}</h3>
                              <Badge tone="bluegray">{EVENT_TYPE_LABEL[event.entryType]}</Badge>
                            </div>
                            {event.reflection && <p className="mt-1 text-xs text-ink-soft">{event.reflection}</p>}
                            {event.tags.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {event.tags.map((tag) => (
                                  <Badge key={tag} tone="brown">
                                    {tag}
                                  </Badge>
                                ))}
                              </div>
                            )}
                            {event.attachments.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {event.attachments.map((att) => (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img key={att.id} src={att.url} alt={att.caption ?? "事件附件"} className="h-20 w-20 rounded-md object-cover" />
                                ))}
                              </div>
                            )}
                            {event.relations.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-1.5">
                                {event.relations.map((rel) => (
                                  <Badge key={rel.id} tone="bluegray">
                                    <Link2 className="h-3 w-3" />
                                    {rel.title}
                                  </Badge>
                                ))}
                              </div>
                            )}
                            <div className="mt-3 flex items-center justify-between">
                              <span className="text-[11px] text-muted">{fmtDateTime(event.occurredAt)}</span>
                              <div className="flex gap-2">
                                <Button variant="outline" size="sm" onClick={() => openEdit(event)}>
                                  <Pencil className="h-3.5 w-3.5" /> 编辑
                                </Button>
                                <Button variant="outline" size="sm" onClick={() => setDeleting(event)}>
                                  <Trash2 className="h-3.5 w-3.5" /> 删除
                                </Button>
                              </div>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <EventEditorDialog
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
            <h3 className="text-sm font-semibold text-ink">删除事件</h3>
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
