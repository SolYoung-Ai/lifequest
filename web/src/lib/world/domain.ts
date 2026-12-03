/**
 * WORLD MAP 世界地图领域模型（纯类型 + 静态元数据，不含读写）。
 *
 * 现代 2D 插画风格，不使用中世纪地图 / 奇幻城堡 / 魔法元素。
 * 七个区域一一对应人生领域；解锁与否由本地真实目标 / 任务 / 技能 / 事件 /
 * 财务记录驱动，门槛口径与云端 0012 migration 保持一致。
 */
import type { RegionKey } from "@/storage/db";

export interface RegionMeta {
  key: RegionKey;
  label: string;
  en: string;
  /** 对应人生领域。 */
  domain: string;
  description: string;
  /** 解锁条件说明（未解锁时展示）。 */
  unlockHint: string;
  /** 占位插画主题（扁平 2D 配色与图形标签，不引用任何奇幻素材）。 */
  motif: "home" | "book" | "brush" | "coins" | "leaf" | "compass" | "briefcase";
  /** 主题色（现代插画风，取自设计令牌语义色）。 */
  tint: string;
}

export const REGIONS: RegionMeta[] = [
  {
    key: "home_base",
    label: "生活基地",
    en: "Home Base",
    domain: "个人生活",
    description: "你日常的作息、状态与生活节奏，是一切成长的出发点。",
    unlockHint: "默认解锁",
    motif: "home",
    tint: "primary",
  },
  {
    key: "knowledge_hub",
    label: "知识枢纽",
    en: "Knowledge Hub",
    domain: "学习",
    description: "学习类技能与已完成的任务，沉淀你的认知与方法。",
    unlockHint: "拥有 1 个学习类技能，或完成 3 个任务",
    motif: "book",
    tint: "info",
  },
  {
    key: "creative_studio",
    label: "创作工作室",
    en: "Creative Studio",
    domain: "创造",
    description: "内容、作品与创意表达，把想法变成可展示的成果。",
    unlockHint: "拥有 1 个创造类技能",
    motif: "brush",
    tint: "accent",
  },
  {
    key: "finance_center",
    label: "财富中心",
    en: "Finance Center",
    domain: "财富",
    description: "现实收支、资产负债与游戏金币，看清财务全貌。",
    unlockHint: "记录 1 笔财务收支，或有金币入账",
    motif: "coins",
    tint: "up",
  },
  {
    key: "health_garden",
    label: "健康花园",
    en: "Health Garden",
    domain: "健康",
    description: "身体、精力与状态的长期养护，持续生长。",
    unlockHint: "拥有 1 个健康类技能",
    motif: "leaf",
    tint: "up",
  },
  {
    key: "exploration_zone",
    label: "探索地带",
    en: "Exploration Zone",
    domain: "探索",
    description: "新体验、外出尝试与人生事件，拓展你的边界。",
    unlockHint: "记录 2 个人生事件",
    motif: "compass",
    tint: "info",
  },
  {
    key: "career_district",
    label: "事业街区",
    en: "Career District",
    domain: "事业",
    description: "长期目标与职业方向，把规划推进到现实。",
    unlockHint: "建立 1 个人生目标",
    motif: "briefcase",
    tint: "primary",
  },
];

export interface RegionDTO {
  key: RegionKey;
  label: string;
  en: string;
  domain: string;
  description: string;
  unlockHint: string;
  motif: RegionMeta["motif"];
  tint: RegionMeta["tint"];
  unlocked: boolean;
  unlockSource: string | null;
  evidence: Record<string, number | boolean>;
  /** 已解锁区域展示的领域摘要数字；未解锁为空。 */
  summary: {
    goals: number;
    quests: number;
    skills: number;
    events: number;
  };
}

/** 技能类别宽松匹配（与云端 like '%xx%' 口径一致）。 */
export function skillCategoryMatches(category: string | null | undefined, keyword: string): boolean {
  return Boolean(category && category.includes(keyword));
}
