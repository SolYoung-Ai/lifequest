/**
 * ACHIEVEMENTS 成就领域模型（纯类型与静态文案，不含数据读写）。
 *
 * 成就分为：预设成就（代码目录内置，达标后本地解锁）与自定义成就（用户自建）。
 * 旧体系 tier：bronze 铜 / silver 银 / gold 金 / platinum 白金（保留兼容展示）；
 * 新体系 rarity：common 普通 / rare 稀有 / epic 史诗 / legendary 传说。
 * 解锁时间、图片、描述、关联人生事件均来自真实本地行数据；未解锁预设不在库内落行。
 */

export const ACHIEVEMENT_TIERS = ["bronze", "silver", "gold", "platinum"] as const;
export type AchievementTier = (typeof ACHIEVEMENT_TIERS)[number];

export const TIER_LABEL: Record<AchievementTier, string> = {
  bronze: "铜",
  silver: "银",
  gold: "金",
  platinum: "白金",
};

export const TIER_TONE: Record<AchievementTier, "muted" | "outline" | "primary" | "up"> = {
  bronze: "muted",
  silver: "outline",
  gold: "primary",
  platinum: "up",
};

export const RARITIES = ["common", "rare", "epic", "legendary"] as const;
export type AchievementRarity = (typeof RARITIES)[number];

export const RARITY_LABEL: Record<AchievementRarity, string> = {
  common: "普通",
  rare: "稀有",
  epic: "史诗",
  legendary: "传说",
};

export const RARITY_TONE: Record<AchievementRarity, "muted" | "outline" | "primary" | "up"> = {
  common: "muted",
  rare: "outline",
  epic: "primary",
  legendary: "up",
};

/** 旧 tier → 新 rarity 的兼容映射。 */
export const TIER_TO_RARITY: Record<AchievementTier, AchievementRarity> = {
  bronze: "common",
  silver: "rare",
  gold: "epic",
  platinum: "legendary",
};

/** 新 rarity → 旧 tier 的兼容回写，保证两处口径一致。 */
export const RARITY_TO_TIER: Record<AchievementRarity, AchievementTier> = {
  common: "bronze",
  rare: "silver",
  epic: "gold",
  legendary: "platinum",
};

export interface AchievementPreset {
  code: string;
  title: string;
  description: string;
  tier: AchievementTier;
  rarity: AchievementRarity;
  icon: string;
  /** 展示给用户看的解锁条件说明。 */
  conditionLabel: string;
}

/** 预设成就目录（与本地解锁规则一一对应）。 */
export const PRESET_ACHIEVEMENTS: AchievementPreset[] = [
  {
    code: "first_quest",
    title: "初露锋芒",
    description: "完成第一个任务",
    tier: "bronze",
    rarity: "common",
    icon: "sparkles",
    conditionLabel: "完成 1 个任务",
  },
  {
    code: "five_quests",
    title: "渐入佳境",
    description: "累计完成 5 个任务",
    tier: "silver",
    rarity: "rare",
    icon: "zap",
    conditionLabel: "累计完成 5 个任务",
  },
  {
    code: "ten_quests",
    title: "行动派",
    description: "累计完成 10 个任务",
    tier: "gold",
    rarity: "epic",
    icon: "flame",
    conditionLabel: "累计完成 10 个任务",
  },
  {
    code: "first_goal",
    title: "规划先行",
    description: "建立第一个人生目标",
    tier: "bronze",
    rarity: "common",
    icon: "target",
    conditionLabel: "建立 1 个人生目标",
  },
  {
    code: "first_skill",
    title: "技能启蒙",
    description: "建立第一项技能",
    tier: "bronze",
    rarity: "common",
    icon: "git-branch",
    conditionLabel: "建立 1 项技能",
  },
];

/** 本地组装后下发的成就行。 */
export interface AchievementDTO {
  id: string;
  code: string | null;
  title: string;
  description: string | null;
  icon: string | null;
  imageUrl: string | null;
  tier: AchievementTier;
  rarity: AchievementRarity;
  isCustom: boolean;
  isHidden: boolean;
  isFavorite: boolean;
  unlockedAt: string | null;
  sourceType: string | null;
  sourceId: string | null;
  condition: unknown | null;
  eventRefId: string | null;
  linkedEventIds: string[];
  linkedEventTitles: string[];
}

/** 自定义成就表单入参。 */
export interface CustomAchievementInput {
  title: string;
  description: string;
  tier: AchievementTier;
  rarity: AchievementRarity;
  imageUrl: string;
  linkedEventIds: string[];
  eventRefId: string | null;
  isHidden: boolean;
}

export interface AchievementBoardDTO {
  achievements: AchievementDTO[];
  events: { id: string; title: string }[];
}
