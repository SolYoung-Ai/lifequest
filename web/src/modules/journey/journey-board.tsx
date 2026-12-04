import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  PenLine,
  Inbox,
  Clock,
  CalendarClock,
  Zap,
  ListChecks,
  Archive,
} from "lucide-react";
import {
  listJourneyEntries,
  upsertJourneyEntry,
  getJourneyDaySummary,
  getJourneyYearReview,
} from "@/storage/services";
import {
  monthGrid,
  weekGrid,
  todayKey,
  formatDay,
  MOOD_OPTIONS,
  MOOD_EMOJI,
  ENERGY_LABEL,
  type DaySummary,
  type YearReview,
} from "@/lib/journey/domain";
import type { JourneyEntryRecord, JourneyMood } from "@/storage/db";
import { Button, Card, CardBody, Badge } from "@/components/ui";
import { EmptyGameState } from "@/components/game";

const WEEK_LABELS = ["一", "二", "三", "四", "五", "六", "日"];

export function JourneyBoard() {
  const today = todayKey();
  const [entries, setEntries] = useState<JourneyEntryRecord[]>([]);
  const [review, setReview] = useState<YearReview | null>(null);
  const [view, setView] = useState<"month" | "week">("month");
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selected, setSelected] = useState(today);
  const [summary, setSummary] = useState<DaySummary | null>(null);

  // 表单
  const [entryDate, setEntryDate] = useState(today);
  const [mood, setMood] = useState<JourneyMood | "">("");
  const [energy, setEnergy] = useState("");
  const [diary, setDiary] = useState("");
  const [saved, setSaved] = useState(false);

  async function reload() {
    try {
      const [list, yearReview] = await Promise.all([
        listJourneyEntries(),
        getJourneyYearReview(new Date().getFullYear()),
      ]);
      setEntries(list);
      setReview(yearReview);
    } catch {
      setEntries([]);
    }
  }

  async function reloadSummary(date: string) {
    try {
      setSummary(await getJourneyDaySummary(date));
    } catch {
      setSummary(null);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  useEffect(() => {
    void reloadSummary(selected);
  }, [selected]);

  const entryByDate = useMemo(() => {
    const map = new Map<string, JourneyEntryRecord>();
    for (const e of entries) map.set(e.entryDate, e);
    return map;
  }, [entries]);

  const rows = useMemo(() => {
    if (view === "week") return [weekGrid(new Date(cursor.year, cursor.month, 15))];
    return monthGrid(cursor.year, cursor.month);
  }, [view, cursor]);

  function shiftMonth(delta: number) {
    setCursor((c) => {
      const d = new Date(c.year, c.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }

  function openDay(key: string) {
    setSelected(key);
    const existing = entryByDate.get(key);
    setEntryDate(key);
    setMood(existing?.mood ?? "");
    setEnergy(existing?.energy != null ? String(existing.energy) : "");
    setDiary(existing?.diary ?? "");
  }

  useEffect(() => {
    openDay(selected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryByDate]);

  async function handleSave() {
    const energyValue = energy === "" ? null : Math.max(1, Math.min(5, Number(energy)));
    await upsertJourneyEntry({
      entryDate,
      mood: mood === "" ? null : mood,
      energy: Number.isNaN(energyValue) ? null : energyValue,
      diary: diary.trim() || null,
    });
    setSaved(true);
    setSelected(entryDate);
    await reload();
    await reloadSummary(entryDate);
    setTimeout(() => setSaved(false), 2000);
  }

  const entry = summary?.entry ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-text">人生旅程</h1>
          <p className="mt-0.5 text-xs text-muted">记录每天的心情、精力与日记；历史补记会标注补记时间，不自动生成心情与日记。</p>
        </div>
        <div className="flex gap-1 rounded-button border border-line bg-surface-2 p-1">
          <Button size="sm" variant={view === "month" ? "primary" : "ghost"} onClick={() => setView("month")}>月历</Button>
          <Button size="sm" variant={view === "week" ? "primary" : "ghost"} onClick={() => setView("week")}>周历</Button>
        </div>
      </div>

      {/* 年度回顾 */}
      {review && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card><CardBody>
            <p className="text-xs text-muted">记录天数</p>
            <p className="num mt-1 text-xl font-bold text-text">{review.recordDays}</p>
          </CardBody></Card>
          <Card><CardBody>
            <p className="text-xs text-muted">日记条数</p>
            <p className="num mt-1 text-xl font-bold text-text">{review.diaryCount}</p>
          </CardBody></Card>
          <Card><CardBody>
            <p className="text-xs text-muted">补记条数</p>
            <p className="num mt-1 text-xl font-bold text-text">{review.backfilledCount}</p>
          </CardBody></Card>
          <Card><CardBody>
            <p className="text-xs text-muted">平均精力</p>
            <p className="num mt-1 text-xl font-bold text-text">{review.avgEnergy ?? "—"}</p>
          </CardBody></Card>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 日历 */}
        <Card>
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-text">
              <CalendarDays className="h-4 w-4 text-primary" />
              {view === "month" ? `${cursor.year}年${cursor.month + 1}月` : "本周"}
            </h3>
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" onClick={() => shiftMonth(-1)}><ChevronLeft className="h-4 w-4" /></Button>
              <Button size="sm" variant="ghost" onClick={() => shiftMonth(1)}><ChevronRight className="h-4 w-4" /></Button>
            </div>
          </div>
          <CardBody>
            <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[11px] text-muted">
              {WEEK_LABELS.map((w) => <span key={w}>{w}</span>)}
            </div>
            <div className="space-y-1">
              {rows.map((row, i) => (
                <div key={i} className="grid grid-cols-7 gap-1">
                  {row.map((cell) => {
                    const entry = entryByDate.get(cell.key);
                    const isToday = cell.key === today;
                    const isSelected = cell.key === selected;
                    return (
                      <button
                        key={cell.key}
                        type="button"
                        onClick={() => openDay(cell.key)}
                        className={
                          "relative flex aspect-square flex-col items-center justify-center rounded-button text-xs transition-all " +
                          (!cell.inMonth ? "text-muted/40 " : "text-text ") +
                          isSelected ? "border border-primary/50 bg-primary/15 " : "hover:bg-surface-2 " +
                          (isToday ? "ring-1 ring-primary/40 " : "")
                        }
                      >
                        <span className="num">{cell.day}</span>
                        {entry?.mood && <span className="text-[10px] leading-none">{MOOD_EMOJI[entry.mood]}</span>}
                        {entry?.diary && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-primary" />}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </CardBody>
        </Card>

        {/* 当日详情 + 记录表单 */}
        <div className="space-y-6">
          <Card>
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h3 className="text-sm font-bold text-text">{formatDay(selected)}</h3>
              {entry?.isBackfilled && <Badge tone="outline"><CalendarClock className="h-3 w-3" /> 补记</Badge>}
            </div>
            <CardBody className="space-y-3">
              {!entry ? (
                <EmptyGameState icon={Inbox} title="这一天还没有记录" description="在下方记录心情、精力或日记。" compact />
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {entry.mood && (
                      <Badge tone="primary">{MOOD_EMOJI[entry.mood]} {MOOD_OPTIONS.find((m) => m.key === entry.mood)?.label}</Badge>
                    )}
                    {entry.energy != null && (
                      <Badge tone="outline">精力 {entry.energy} · {ENERGY_LABEL[entry.energy]}</Badge>
                    )}
                  </div>
                  {entry.diary && (
                    <p className="rounded-button border border-line bg-surface-2 px-3 py-2 text-sm text-text">{entry.diary}</p>
                  )}
                  <p className="flex items-center gap-1 text-[11px] text-muted">
                    <Clock className="h-3 w-3" /> 记录于 {new Date(entry.recordedAt).toLocaleString("zh-CN")}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 border-t border-line pt-3 text-center">
                <div>
                  <p className="num text-lg font-bold text-text">{summary?.doneQuestCount ?? 0}</p>
                  <p className="flex items-center justify-center gap-1 text-[11px] text-muted"><ListChecks className="h-3 w-3" /> 完成任务</p>
                </div>
                <div>
                  <p className="num text-lg font-bold text-text">{summary?.goldEarned ?? 0}</p>
                  <p className="flex items-center justify-center gap-1 text-[11px] text-muted"><Zap className="h-3 w-3" /> 获得 GOLD</p>
                </div>
                <div>
                  <p className="num text-lg font-bold text-text">{summary?.eventCount ?? 0}</p>
                  <p className="flex items-center justify-center gap-1 text-[11px] text-muted"><Archive className="h-3 w-3" /> 人生事件</p>
                </div>
              </div>
            </CardBody>
          </Card>

          <Card>
            <div className="flex items-center gap-2 border-b border-line px-5 py-4">
              <PenLine className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-bold text-text">记录 / 补记</h3>
            </div>
            <CardBody className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-muted">发生日期</span>
                <input
                  type="date"
                  value={entryDate}
                  max={today}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
                />
              </label>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-muted">心情（可留空）</span>
                <div className="flex flex-wrap gap-1.5">
                  {MOOD_OPTIONS.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setMood(mood === m.key ? "" : m.key)}
                      className={
                        "rounded-button border px-2.5 py-1 text-xs transition-all " +
                        (mood === m.key ? "border-primary/50 bg-primary/15 text-primary" : "border-line bg-surface-2 text-muted")
                      }
                    >
                      {m.emoji} {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-muted">主观精力（1–5，可留空）</span>
                <select
                  value={energy}
                  onChange={(e) => setEnergy(e.target.value)}
                  className="h-10 w-full rounded-button border border-line bg-surface-2 px-3 text-sm text-text"
                >
                  <option value="">未记录</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>{n} · {ENERGY_LABEL[n]}</option>
                  ))}
                </select>
              </label>

              <textarea
                className="w-full rounded-button border border-line bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                rows={4}
                value={diary}
                onChange={(e) => setDiary(e.target.value)}
                placeholder="今天发生了什么？（日记，可选）"
              />

              <div className="flex items-center gap-3">
                <Button onClick={handleSave}>保存记录</Button>
                {saved && <span className="text-xs text-up">已保存到本地</span>}
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
