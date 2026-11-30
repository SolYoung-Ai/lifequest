/**
 * PLAN 四级目标领域模型（纯类型与静态文案，不含数据读写）。
 *
 * 层级自上而下：
 *   vision     LIFE VISION 人生愿景
 *   long_term  长期目标
 *   milestone  阶段里程碑
 *   action     行动计划
 */

export const GOAL_TIERS = ["vision", "long_term", "milestone", "action"] as const;
export type GoalTier = (typeof GOAL_TIERS)[number];

export const GOAL_STATUSES = ["active", "achieved", "archived"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

/** 层级序号：父级序号必须小于子级，防止跨层倒挂。 */
export const TIER_RANK: Record<GoalTier, number> = {
  vision: 0,
  long_term: 1,
  milestone: 2,
  action: 3,
};

export const TIER_LABEL: Record<GoalTier, string> = {
  vision: "LIFE VISION",
  long_term: "长期目标",
  milestone: "阶段里程碑",
  action: "行动计划",
};

export const TIER_BADGE_TONE: Record<GoalTier, "accent" | "bluegray" | "brown" | "sage"> = {
  vision: "accent",
  long_term: "bluegray",
  milestone: "brown",
  action: "sage",
};

export const STATUS_LABEL: Record<GoalStatus, string> = {
  active: "进行中",
  achieved: "已达成",
  archived: "已归档",
};

export const STATUS_TONE: Record<GoalStatus, "sage" | "accent" | "muted"> = {
  active: "accent",
  achieved: "sage",
  archived: "muted",
};

export const PRIORITY_LABEL: Record<number, string> = {
  1: "最高",
  2: "高",
  3: "中",
  4: "低",
  5: "最低",
};

/** 表单入参（创建 / 编辑共用）。 */
export interface GoalFormInput {
  title: string;
  tier: GoalTier;
  description: string;
  parentGoalId: string | null;
  startDate: string | null;
  targetDate: string | null;
  priority: number;
  status: GoalStatus;
  successCriteria: string;
  manualProgress: number;
  linkedQuestIds: string[];
  linkedSkillIds: string[];
}

/** 服务端组装后下发给前端的目标节点（含真实计算进度与关联）。 */
export interface GoalDTO {
  id: string;
  tier: GoalTier;
  title: string;
  description: string | null;
  parentGoalId: string | null;
  startDate: string | null;
  targetDate: string | null;
  priority: number;
  status: GoalStatus;
  successCriteria: string | null;
  manualProgress: number;
  /** 依据子目标完成情况 / 关联任务完成占比 / 用户明确确认进度计算得出，禁止前端伪造。 */
  progress: number;
  questTotal: number;
  questDone: number;
  linkedQuestIds: string[];
  linkedSkillIds: string[];
  children: GoalDTO[];
  createdAt: string;
}

export interface QuestOptionDTO {
  id: string;
  title: string;
  status: string;
}

export interface SkillOptionDTO {
  id: string;
  name: string;
  category: string | null;
}

export interface GoalBoardDTO {
  goals: GoalDTO[];
  quests: QuestOptionDTO[];
  skills: SkillOptionDTO[];
}
