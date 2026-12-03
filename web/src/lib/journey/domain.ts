/**
 * JOURNEY 人生旅程领域模型（纯类型、日期工具与聚合纯函数，不含数据读写）。
 *
 * 口径约束：
 *  - 心情、精力、日记只保存用户真实记录；不自动生成虚假心情或日记。
 *  - 补记历史记录时保留 entryDate（发生日）与 recordedAt（记录时间），并标注补记。
 *  - 每日任务统计、当日奖励由任务 / 流水按真实日期聚合，不在本表冗余存假数据。
 */

import type { JourneyEntryRecord, JourneyMood } from "@/storage/db";

export const MOOD_OPTIONS: { key: JourneyMood; label: string; emoji: string }[] = [
  { key: "happy", label: "愉悦", emoji: "😄" },
  { key: "calm", label: "平静", emoji: "😌" },
  { key: "tired", label: "疲惫", emoji: "😮‍💨" },
  { key: "anxious", label: "焦虑", emoji: "😰" },
  { key: "sad", label: "低落", emoji: "😢" },
  { key: "angry", label: "烦躁", emoji: "😠" },
];

export const MOOD_LABEL: Record<JourneyMood, string> = Object.fromEntries(
  MOOD_OPTIONS.map((m) => [m.key, m.label]),
) as Record<JourneyMood, string>;

export const MOOD_EMOJI: Record<JourneyMood, string> = Object.fromEntries(
  MOOD_OPTIONS.map((m) => [m.key, m.emoji]),
) as Record<JourneyMood, string>;

export const ENERGY_LABEL: Record<number, string> = {
  1: "很低",
  2: "偏低",
  3: "一般",
  4: "充沛",
  5: "饱满",
};

const pad = (n: number) => String(n).padStart(2, "0");

/** 本地时区自然日键 YYYY-MM-DD（避免 toISOString 的时区偏移）。 */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(): string {
  return dayKey(new Date());
}

/** 解析 YYYY-MM-DD 为本地 Date。 */
export function parseDay(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function formatDay(key: string): string {
  const d = parseDay(key);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 月历格子（周一开头）；返回 6 行 × 7 列，含前后月补位。 */
export function monthGrid(year: number, month: number): { key: string; day: number; inMonth: boolean }[][] {
  const first = new Date(year, month, 1);
  // getDay(): 0 周日 → 转到周一开头
  const lead = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: { key: string; day: number; inMonth: boolean }[] = [];
  for (let i = 0; i < lead; i++) {
    const d = new Date(year, month, 1 - lead + i);
    cells.push({ key: dayKey(d), day: d.getDate(), inMonth: false });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({ key: dayKey(new Date(year, month, day)), day, inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    const last = cells[cells.length - 1];
    const next = parseDay(last.key);
    next.setDate(next.getDate() + 1);
    cells.push({ key: dayKey(next), day: next.getDate(), inMonth: false });
  }
  const rows: { key: string; day: number; inMonth: boolean }[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

/** 以锚点日为基准的当前周（周一开头）。 */
export function weekGrid(anchor: Date): { key: string; day: number; inMonth: boolean }[] {
  const start = new Date(anchor);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return { key: dayKey(d), day: d.getDate(), inMonth: true };
  });
}

export interface DaySummary {
  entry: JourneyEntryRecord | null;
  questCount: number;
  doneQuestCount: number;
  goldEarned: number;
  eventCount: number;
}

export interface YearReview {
  year: number;
  recordDays: number;
  diaryCount: number;
  backfilledCount: number;
  avgMood: number | null;
  avgEnergy: number | null;
  moodDistribution: Record<JourneyMood, number>;
}

/** 年度回顾：只基于真实条目聚合；无记录时各项为空 / 0。 */
export function summarizeYear(entries: JourneyEntryRecord[], year: number): YearReview {
  const inYear = entries.filter((e) => e.entryDate.startsWith(String(year)));
  const moods = inYear.filter((e) => e.mood !== null);
  const energies = inYear.filter((e) => e.energy !== null);
  const moodScore: Record<JourneyMood, number> = { happy: 5, calm: 4, angry: 2, anxious: 2, sad: 1, tired: 2 };
  const moodDistribution = { happy: 0, calm: 0, tired: 0, anxious: 0, sad: 0, angry: 0 };
  let moodSum = 0;
  for (const e of moods) {
    moodDistribution[e.mood as JourneyMood] += 1;
    moodSum += moodScore[e.mood as JourneyMood];
  }
  const energySum = energies.reduce((s, e) => s + (e.energy ?? 0), 0);
  return {
    year,
    recordDays: inYear.length,
    diaryCount: inYear.filter((e) => (e.diary ?? "").trim().length > 0).length,
    backfilledCount: inYear.filter((e) => e.isBackfilled).length,
    avgMood: moods.length ? Math.round((moodSum / moods.length) * 10) / 10 : null,
    avgEnergy: energies.length ? Math.round((energySum / energies.length) * 10) / 10 : null,
    moodDistribution,
  };
}
