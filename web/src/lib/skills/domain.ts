/**
 * SKILLS 技能树领域模型（纯类型与静态文案，不含数据读写）。
 *
 * 技能四态：
 *   exploring 未探索 —— 低对比度，尚未投入
 *   learning  学习中 —— 强调色，正在成长
 *   mastered  已掌握 —— 明确完成状态
 *   locked    锁定   —— 展示解锁条件，满足前置后可解锁
 */

export const SKILL_STATES = ["exploring", "learning", "mastered", "locked"] as const;
export type SkillState = (typeof SKILL_STATES)[number];

export const STATE_LABEL: Record<SkillState, string> = {
  exploring: "未探索",
  learning: "学习中",
  mastered: "已掌握",
  locked: "锁定",
};

/** 节点与徽章配色（对应设计令牌）。 */
export const STATE_TONE: Record<SkillState, "muted" | "primary" | "up" | "outline"> = {
  exploring: "muted",
  learning: "primary",
  mastered: "up",
  locked: "outline",
};

export const MASTERY_LABEL: Record<string, string> = {
  novice: "入门",
  beginner: "进阶",
  proficient: "熟练",
  expert: "精通",
  master: "大师",
};

export const RECORD_TYPE_LABEL: Record<string, string> = {
  gain: "获得经验",
  review: "复盘巩固",
  reset: "经验调整",
};

export const RECORD_TYPES = ["gain", "review", "reset"] as const;
export type RecordType = (typeof RECORD_TYPES)[number];

/** 技能七大类目。 */
export const SKILL_CATEGORIES = ["学习", "创造", "事业", "财富", "健康", "社交", "自定义"] as const;
export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

/** 表单入参（创建 / 编辑共用）。 */
export interface SkillFormInput {
  name: string;
  category: string;
  description: string;
  parentSkillId: string | null;
  state: SkillState;
  learningGoal: string;
  unlockCondition: string;
  linkedQuestIds: string[];
  linkedEventIds: string[];
  prerequisiteIds: string[];
}

export interface SkillRecordDTO {
  id: string;
  changeType: string;
  amount: number;
  note: string | null;
  recordedAt: string;
}

export interface SkillDTO {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  level: number;
  xp: number;
  mastery: string;
  state: SkillState;
  parentSkillId: string | null;
  learningGoal: string | null;
  unlockCondition: string | null;
  linkedQuestIds: string[];
  linkedEventIds: string[];
  prerequisiteIds: string[];
  children: SkillDTO[];
  records: SkillRecordDTO[];
  createdAt: string;
}

export interface QuestOptionDTO {
  id: string;
  title: string;
  status: string;
}

export interface EventOptionDTO {
  id: string;
  title: string;
  occurredAt: string;
}

export interface SkillBoardDTO {
  skills: SkillDTO[];
  quests: QuestOptionDTO[];
  events: EventOptionDTO[];
  categories: string[];
}
