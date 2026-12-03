/**
 * RANDOM EVENTS 随机事件领域模型（纯类型 + 规则常量 + 校验，不含读写）。
 *
 * 事件类型：每日挑战 / 双倍经验活动 / 探索挑战 / 周末任务 / 隐藏成就。
 * 奖励白名单：仅 XP / 金币 / 成就三类，数值可兑现；不生成无法完成或无法
 * 兑现的奖励。所有事件行自带 trace 追溯来源与生成日期。
 */
import type { RandomEventReward, RandomEventType } from "@/storage/db";

export interface EventTypeMeta {
  key: RandomEventType;
  label: string;
  description: string;
  /** 奖励上限（与云端约束一致：XP ≤ 500，金币 ≤ 200）。 */
  maxXp: number;
  maxGold: number;
}

export const EVENT_TYPES: EventTypeMeta[] = [
  { key: "daily_challenge", label: "每日挑战", description: "今天完成一件收尾小事，保持节奏。", maxXp: 20, maxGold: 0 },
  { key: "double_xp", label: "双倍经验活动", description: "限时专注，完成任务可获得额外经验。", maxXp: 30, maxGold: 0 },
  { key: "exploration", label: "探索挑战", description: "尝试一件没做过的小事，记录新体验。", maxXp: 25, maxGold: 0 },
  { key: "weekend", label: "周末任务", description: "利用周末推进一个搁置的目标。", maxXp: 0, maxGold: 20 },
  { key: "hidden_achievement", label: "隐藏成就", description: "达成隐藏条件，解锁一枚专属成就。", maxXp: 0, maxGold: 0 },
];

export const EVENT_TYPE_MAP: Record<RandomEventType, EventTypeMeta> = Object.fromEntries(
  EVENT_TYPES.map((t) => [t.key, t]),
) as Record<RandomEventType, EventTypeMeta>;

/** 奖励是否落在白名单内且数值可兑现。 */
export function rewardIsValid(type: RandomEventType, reward: RandomEventReward): boolean {
  const meta = EVENT_TYPE_MAP[type];
  if (!meta) return false;
  const xp = reward.xp ?? 0;
  const gold = reward.gold ?? 0;
  if (xp < 0 || gold < 0) return false;
  if (xp > meta.maxXp || gold > meta.maxGold) return false;
  if (reward.achievement && !reward.achievement.title?.trim()) return false;
  // 隐藏成就类型必须给成就；其余类型只给可兑现的 XP / 金币。
  if (type === "hidden_achievement" && !reward.achievement) return false;
  if (type !== "hidden_achievement" && reward.achievement) return false;
  return true;
}

/** 自然日键 YYYY-MM-DD（本地时区口径，与旅程记录一致）。 */
export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** 是否周末（周六 / 周日）。 */
export function isWeekend(d: Date): boolean {
  const w = d.getDay();
  return w === 0 || w === 6;
}
