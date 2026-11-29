/**
 * THE BEGINNING · 人生初始化系统 —— 共享类型定义
 *
 * 设计原则：
 * - 题库、分支规则、计分映射均为固定配置，前端与服务端共用；
 * - 行为倾向分数只来自固定题目的选项计分，禁止由 AI 编造；
 * - AI 仅作为可选补充追问，不可用时基础问答与规则建议必须照常完成。
 */

/** 11 个问答维度 */
export type DimensionKey =
  | "stage"
  | "identity"
  | "career"
  | "trait"
  | "skill"
  | "interest"
  | "value"
  | "life_state"
  | "future"
  | "resource"
  | "growth";

/** 六个行为偏好维度 */
export type BehaviorKey =
  | "autonomy"
  | "planning"
  | "exploration"
  | "decision"
  | "learning"
  | "drive";

export type QuestionType = "single" | "multi" | "text";

/** 单个选项：可携带六维计分增量与标签 */
export interface QuestionOption {
  value: string;
  label: string;
  /** 该选项对六个行为维度的计分增量（-2 ~ +2） */
  score?: Partial<Record<BehaviorKey, number>>;
  tags?: string[];
}

export interface Question {
  /** 题库唯一键，落库 question_key */
  key: string;
  dimension: DimensionKey;
  prompt: string;
  hint?: string;
  type: QuestionType;
  options?: QuestionOption[];
  /** 是否允许跳过（非必要问题默认可跳过） */
  skippable?: boolean;
  /** 触发分支后追加的追问题目键（由 branches.ts 规则驱动，此处仅作标注） */
  followUpKeys?: string[];
}

/** 分支规则：当某题选中某选项时，追加对应的追问题目 */
export interface BranchRule {
  /** 触发来源题目键 */
  questionKey: string;
  /** 命中的选项值 */
  matchValue: string;
  /** 命中后追加的追问题目键，按顺序展示 */
  followUpKeys: string[];
  /** 分支标识，便于文档与埋点 */
  branch: "student" | "employed" | "freelancer" | "transition";
}

/** 单题答案：单选字符串 / 多选字符串数组 / 文本或跳过标记 */
export type AnswerValue =
  | string
  | string[]
  | { text?: string; skipped?: boolean };

/** 会话内答案集合：question_key -> 答案 */
export type AnswerMap = Record<string, AnswerValue>;

/** 六维行为倾向得分（归一化到 0~100） */
export type BehaviorScores = Record<BehaviorKey, number>;

export interface BehaviorReport {
  scores: BehaviorScores;
  summary: string;
  strengths: string[];
  exploration: string[];
  taskPreference: string;
  learningPreference: string;
}

export interface DraftSkill {
  name: string;
  category: string;
  description: string;
}

export interface DraftGoal {
  title: string;
  description: string;
  horizon: "short" | "medium" | "long";
}

/** 预览态生成结果：用户确认前不落库 */
export interface OnboardingDraft {
  profile: {
    displayName: string;
    personaTitle: string;
    location: string;
    occupation: string;
    bio: string;
    lifeVision: string;
    values: string[];
  };
  behavior: BehaviorReport;
  skillSuggestions: DraftSkill[];
  directionSuggestions: string[];
  goalSuggestions: DraftGoal[];
}

/** 服务端返回的进度快照（用于刷新恢复） */
export interface OnboardingProgress {
  sessionId: string | null;
  answers: AnswerMap;
  step: number;
  completed: boolean;
}
