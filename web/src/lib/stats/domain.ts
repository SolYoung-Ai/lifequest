/**
 * 六维属性领域模型（纯类型与静态口径，不含数据读写）。
 *
 * 维度：INT 理智 / STR 体魄 / VIT 活力 / CHA 魅力 / WIS 智慧 / CRE 创造。
 *
 * 口径约束（与云端一致）：
 *  - 属性只能由有效的成长记录（任务 / 目标 / 技能 / 成就）或明确的用户记录产生；
 *    不存在“任务完成后随机加属性”的入口。
 *  - 这里的数值仅为游戏内成长记录口径，不构成对真实健康、智力或心理状态的测量。
 */

import type { StatKey, StatSourceType } from "@/storage/db";

export interface StatMeta {
  key: StatKey;
  label: string;
  en: string;
  hint: string;
  /** 关联技能类别（与技能树 category 对齐）。 */
  relatedCategories: string[];
}

export const STAT_META: StatMeta[] = [
  { key: "int", label: "理智", en: "INT", hint: "逻辑与分析", relatedCategories: ["学习"] },
  { key: "str", label: "体魄", en: "STR", hint: "力量与耐力", relatedCategories: ["健康"] },
  { key: "vit", label: "活力", en: "VIT", hint: "精力与状态", relatedCategories: ["健康"] },
  { key: "cha", label: "魅力", en: "CHA", hint: "表达与联结", relatedCategories: ["社交"] },
  { key: "wis", label: "智慧", en: "WIS", hint: "经验与判断", relatedCategories: ["学习", "事业"] },
  { key: "cre", label: "创造", en: "CRE", hint: "创作与突破", relatedCategories: ["创造"] },
];

export const STAT_MAP: Record<StatKey, StatMeta> = Object.fromEntries(
  STAT_META.map((m) => [m.key, m]),
) as Record<StatKey, StatMeta>;

export const STAT_SOURCE_LABEL: Record<StatSourceType, string> = {
  quest: "任务",
  goal: "目标",
  skill: "技能",
  achievement: "成就",
  manual: "手动记录",
  admin: "管理记录",
};

export interface StatLogDTO {
  id: string;
  attribute: StatKey;
  delta: number;
  balanceAfter: number;
  sourceType: StatSourceType;
  sourceId: string | null;
  note: string | null;
  recordedAt: string;
}

export interface StatDTO {
  key: StatKey;
  label: string;
  en: string;
  hint: string;
  value: number;
  logs: StatLogDTO[];
}

export interface StatBoardDTO {
  stats: StatDTO[];
  logs: StatLogDTO[];
}

/** 数值夹紧在 0–100 游戏口径内。 */
export function clampStat(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}
