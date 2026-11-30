/**
 * QUESTS 任务领域模型（纯类型与静态文案，不含数据读写）。
 *
 * 任务类型：
 *   main      主线任务
 *   side      支线任务
 *   daily     日常任务
 *   challenge 限时挑战
 *   boss      人生 Boss
 *
 * 规则口径：
 *  - 未完成任务不扣经验；休息不降级；不设连续打卡；
 *  - 经验只由后端流水写入，前端不直接修改经验数字；
 *  - 完成任务由数据库函数在单事务内完成校验、状态更新、记账与成就检查。
 */

export const QUEST_TYPES = ["main", "side", "daily", "challenge", "boss"] as const;
export type QuestType = (typeof QUEST_TYPES)[number];

export const QUEST_STATUSES = ["open", "in_progress", "done", "abandoned"] as const;
export type QuestStatus = (typeof QUEST_STATUSES)[number];

export const DIFFICULTIES = ["easy", "normal", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const TYPE_LABEL: Record<QuestType, string> = {
  main: "主线任务",
  side: "支线任务",
  daily: "日常任务",
  challenge: "限时挑战",
  boss: "人生 Boss",
};

export const STATUS_LABEL: Record<QuestStatus, string> = {
  open: "待开始",
  in_progress: "进行中",
  done: "已完成",
  abandoned: "已放弃",
};

export const STATUS_TONE: Record<QuestStatus, "muted" | "accent" | "sage" | "outline"> = {
  open: "muted",
  in_progress: "accent",
  done: "sage",
  abandoned: "outline",
};

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: "简单",
  normal: "中等",
  hard: "困难",
};

export const PRIORITY_LABEL: Record<number, string> = {
  1: "最高",
  2: "高",
  3: "中",
  4: "低",
  5: "最低",
};

/** 表单入参（创建 / 编辑共用）。 */
export interface QuestFormInput {
  title: string;
  description: string;
  type: QuestType;
  status: QuestStatus;
  difficulty: Difficulty;
  priority: number;
  xpReward: number;
  startDate: string | null;
  dueDate: string | null;
  goalId: string | null;
  skillId: string | null;
  evidence: string;
}

/** 服务端组装后下发给前端的任务行。 */
export interface QuestDTO {
  id: string;
  title: string;
  description: string | null;
  type: QuestType;
  status: QuestStatus;
  difficulty: Difficulty;
  priority: number;
  xpReward: number;
  startDate: string | null;
  dueDate: string | null;
  completedAt: string | null;
  evidence: string | null;
  goalId: string | null;
  goalTitle: string | null;
  skillId: string | null;
  skillName: string | null;
  createdAt: string;
}

export interface GoalOptionDTO {
  id: string;
  title: string;
}

export interface SkillOptionDTO {
  id: string;
  name: string;
}

export interface QuestBoardDTO {
  quests: QuestDTO[];
  goals: GoalOptionDTO[];
  skills: SkillOptionDTO[];
}

/** 经验流水行（统一账本，只读展示）。 */
export interface XPTransactionDTO {
  id: string;
  refType: string;
  refId: string | null;
  xpDelta: number;
  balanceAfter: number;
  detail: Record<string, unknown> | null;
  occurredAt: string;
}
