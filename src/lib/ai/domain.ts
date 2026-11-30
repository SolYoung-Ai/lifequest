import { GOAL_TIERS, type GoalTier } from "@/lib/plan/domain";
import { QUEST_TYPES, DIFFICULTIES, type QuestType, type Difficulty } from "@/lib/quests/domain";
import { GUIDE_CATEGORIES, type GuideCategory } from "@/lib/guides/domain";

/**
 * AI GUIDE 领域模型：能力定义、草稿结构与结构校验。
 *
 * 安全约束：
 *  - AI 输出一律视为「草稿」，必须经用户在前端确认后，再由既有业务动作写库；
 *  - 本文件不做任何数据库写入，也不包含任何密钥；
 *  - 返回结构不满足预期时，按格式错误处理，不向库内落任何内容。
 */

export const AI_CAPABILITIES = [
  "persona_explain",
  "goal_breakdown",
  "skill_advice",
  "guide_digest",
] as const;
export type AiCapability = (typeof AI_CAPABILITIES)[number];

export const AI_CAPABILITY_META: Record<
  AiCapability,
  { label: string; description: string; placeholder: string }
> = {
  persona_explain: {
    label: "个人画像解释",
    description: "结合现有画像与价值观，用一段话说清你的当前状态与优势。",
    placeholder: "补充一句你最近的状态或困惑（可选），例如：最近在探索职业方向……",
  },
  goal_breakdown: {
    label: "人生目标拆解",
    description: "把你写下的目标拆成可执行的阶段目标与任务草稿。",
    placeholder: "写下你想拆解的目标，例如：一年内完成职业转型到独立开发者……",
  },
  skill_advice: {
    label: "技能发展建议",
    description: "对照现有技能，给出下一步值得补充的技能与练习方向。",
    placeholder: "补充你希望重点提升的方向（可选），例如：想把内容产品化……",
  },
  guide_digest: {
    label: "人生攻略整理",
    description: "基于已有存档与攻略，整理一份可复用的经验攻略草稿。",
    placeholder: "说明这份攻略想解决的问题（可选），例如：如何稳定输出短视频内容……",
  },
};

// ── 草稿结构（均为待确认内容，不直接写库） ──

export interface AiGoalDraft {
  title: string;
  description: string;
  tier: GoalTier;
  priority: number;
  successCriteria: string;
}

export interface AiQuestDraft {
  title: string;
  description: string;
  type: QuestType;
  difficulty: Difficulty;
  priority: number;
  xpReward: number;
}

export interface AiSkillDraft {
  name: string;
  category: string;
  description: string;
}

export interface AiGuideDraft {
  title: string;
  scenario: string;
  category: GuideCategory;
  summary: string;
  steps: string[];
}

export type AiProposal =
  | { kind: "persona"; summary: string; highlights: string[] }
  | { kind: "goals"; goals: AiGoalDraft[]; quests: AiQuestDraft[] }
  | { kind: "skills"; items: AiSkillDraft[] }
  | { kind: "guide"; draft: AiGuideDraft };

export type AiErrorReason =
  | "unavailable"
  | "timeout"
  | "rate_limit"
  | "balance"
  | "format"
  | "auth"
  | "unknown";

export type AiActionResult =
  | { ok: true; proposal: AiProposal; provider: string; model: string }
  | { ok: false; reason: AiErrorReason; message: string };

// ── 结构校验 ──

function str(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

function intInRange(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isInteger(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function asGoalTier(value: unknown): GoalTier {
  return GOAL_TIERS.includes(value as GoalTier) ? (value as GoalTier) : "action";
}

function asQuestType(value: unknown): QuestType {
  return QUEST_TYPES.includes(value as QuestType) ? (value as QuestType) : "side";
}

function asDifficulty(value: unknown): Difficulty {
  return DIFFICULTIES.includes(value as Difficulty) ? (value as Difficulty) : "normal";
}

function asGuideCategory(value: unknown): GuideCategory {
  return GUIDE_CATEGORIES.includes(value as GuideCategory) ? (value as GuideCategory) : "life";
}

function validateGoal(raw: unknown): AiGoalDraft | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const title = str(r.title, 80);
  if (!title) return null;
  return {
    title,
    description: str(r.description, 500) ?? "",
    tier: asGoalTier(r.tier),
    priority: intInRange(r.priority, 1, 5, 3),
    successCriteria: str(r.successCriteria, 300) ?? "",
  };
}

function validateQuest(raw: unknown): AiQuestDraft | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const title = str(r.title, 80);
  if (!title) return null;
  return {
    title,
    description: str(r.description, 300) ?? "",
    type: asQuestType(r.type),
    difficulty: asDifficulty(r.difficulty),
    priority: intInRange(r.priority, 1, 5, 3),
    xpReward: intInRange(r.xpReward, 5, 500, 20),
  };
}

function validateSkill(raw: unknown): AiSkillDraft | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const name = str(r.name, 80);
  if (!name) return null;
  return {
    name,
    category: str(r.category, 40) ?? "",
    description: str(r.description, 300) ?? "",
  };
}

function validateGuide(raw: unknown): AiGuideDraft | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const title = str(r.title, 80);
  if (!title) return null;
  const steps = Array.isArray(r.steps)
    ? r.steps.map((s) => str(s, 200)).filter((s): s is string => Boolean(s))
    : [];
  return {
    title,
    scenario: str(r.scenario, 200) ?? "",
    category: asGuideCategory(r.category),
    summary: str(r.summary, 500) ?? "",
    steps,
  };
}

/** 按能力校验模型返回的 JSON；不通过则返回 null，由动作层映射为格式错误。 */
export function validateProposal(capability: AiCapability, raw: unknown): AiProposal | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;

  switch (capability) {
    case "persona_explain": {
      const summary = str(r.summary, 800);
      if (!summary) return null;
      const highlights = Array.isArray(r.highlights)
        ? r.highlights.map((h) => str(h, 120)).filter((h): h is string => Boolean(h))
        : [];
      return { kind: "persona", summary, highlights: highlights.slice(0, 6) };
    }
    case "goal_breakdown": {
      const goals = Array.isArray(r.goals) ? r.goals.map(validateGoal).filter((g): g is AiGoalDraft => Boolean(g)) : [];
      const quests = Array.isArray(r.quests) ? r.quests.map(validateQuest).filter((q): q is AiQuestDraft => Boolean(q)) : [];
      if (goals.length === 0 && quests.length === 0) return null;
      return { kind: "goals", goals: goals.slice(0, 6), quests: quests.slice(0, 8) };
    }
    case "skill_advice": {
      const items = Array.isArray(r.items) ? r.items.map(validateSkill).filter((s): s is AiSkillDraft => Boolean(s)) : [];
      if (items.length === 0) return null;
      return { kind: "skills", items: items.slice(0, 6) };
    }
    case "guide_digest": {
      const draft = validateGuide(r.draft ?? r);
      if (!draft) return null;
      return { kind: "guide", draft };
    }
    default:
      return null;
  }
}
