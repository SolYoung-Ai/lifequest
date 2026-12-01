import { QUESTION_MAP } from "./questions";
import type {
  AnswerMap,
  BehaviorKey,
  BehaviorReport,
  BehaviorScores,
} from "./types";

/** 六个行为维度的展示名 */
export const BEHAVIOR_LABELS: Record<BehaviorKey, string> = {
  autonomy: "自主倾向",
  planning: "计划倾向",
  exploration: "探索倾向",
  decision: "决策倾向",
  learning: "学习倾向",
  drive: "驱动倾向",
};

const BEHAVIOR_KEYS: BehaviorKey[] = [
  "autonomy",
  "planning",
  "exploration",
  "decision",
  "learning",
  "drive",
];

/** 读取某题选中的选项对象（单选/多选/文本统一处理） */
function selectedOptionValues(answers: AnswerMap, questionKey: string): string[] {
  const v = answers[questionKey];
  if (!v) return [];
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v;
  return v.text ? [v.text] : [];
}

/**
 * 计算六维得分（0~100）。
 * 每个维度由对应题目的选项计分增量累加；单题增量区间 -2~+2，映射到 0~100。
 * 分数仅代表用户在题目中的自我描述倾向，不构成科学人格测量。
 */
export function computeScores(answers: AnswerMap): BehaviorScores {
  const raw: Record<BehaviorKey, number> = {
    autonomy: 0,
    planning: 0,
    exploration: 0,
    decision: 0,
    learning: 0,
    drive: 0,
  };

  for (const question of Object.values(QUESTION_MAP)) {
    if (!question.options) continue;
    const selected = selectedOptionValues(answers, question.key);
    for (const option of question.options) {
      if (!selected.includes(option.value) || !option.score) continue;
      for (const key of BEHAVIOR_KEYS) {
        const delta = option.score[key];
        if (typeof delta === "number") raw[key] += delta;
      }
    }
  }

  const scores = {} as BehaviorScores;
  for (const key of BEHAVIOR_KEYS) {
    // raw 理论区间 [-2, 2]，映射到 0~100，中点 50
    const normalized = 50 + (raw[key] / 2) * 50;
    scores[key] = Math.round(Math.min(100, Math.max(0, normalized)));
  }
  return scores;
}

/** 按得分区间给出倾向标签 */
export function labelFor(_key: BehaviorKey, score: number): string {
  if (score >= 75) return "明显偏高";
  if (score >= 55) return "偏强";
  if (score >= 45) return "折中";
  if (score >= 25) return "偏弱";
  return "明显偏低";
}

function topDimensions(scores: BehaviorScores, n: number): BehaviorKey[] {
  return [...BEHAVIOR_KEYS]
    .sort((a, b) => scores[b] - scores[a])
    .slice(0, n);
}

/** 由固定规则生成行为画像报告（AI 不可用时的兜底实现） */
export function computeBehaviorReport(answers: AnswerMap): BehaviorReport {
  const scores = computeScores(answers);
  const top = topDimensions(scores, 2);

  const summary = `你在「${BEHAVIOR_LABELS[top[0]]}」和「${BEHAVIOR_LABELS[top[1]]}」上倾向更突出；分数基于本次问答的自我描述，用于匹配任务与学习方式，不代表人格定论。`;

  const strengths: string[] = [];
  if (scores.autonomy >= 60) strengths.push("自主性强，适合自己拆解并推进任务");
  if (scores.planning >= 60) strengths.push("计划性好，适合按阶段交付的目标");
  if (scores.exploration >= 60) strengths.push("探索欲强，适合多方向试错型任务");
  if (scores.decision >= 60) strengths.push("决策果断，适合需要快速拍板的场景");
  if (scores.learning >= 60) strengths.push("动手学习快，适合项目制练习");
  if (scores.drive >= 60) strengths.push("内驱稳定，可承担长期目标");
  if (strengths.length === 0) strengths.push("先从低门槛、可复盘的小任务建立节奏");

  const exploration: string[] = [];
  if (scores.exploration < 45) exploration.push("可在熟悉领域之外，每月安排一次轻量新尝试");
  if (scores.planning < 45) exploration.push("练习把大目标拆成周计划，降低执行阻力");
  if (scores.autonomy < 45) exploration.push("在重大选择上练习先写自己的判断，再参考他人");
  if (exploration.length === 0) exploration.push("保持当前节奏，定期复盘方向与投入");

  const taskPreference =
    scores.planning >= 60
      ? "偏好有明确阶段、可按计划交付的任务"
      : scores.planning < 45
        ? "偏好弹性、可自主安排节奏的任务"
        : "介于结构化与弹性之间，按周复盘推进即可";

  const learningPreference =
    scores.learning >= 60
      ? "项目制学习：在真实任务里边做边练"
      : scores.learning >= 45
        ? "理论与实践结合：先搭框架再落地练习"
        : "同伴式学习：通过交流和复盘巩固知识";

  return {
    scores,
    summary,
    strengths,
    exploration,
    taskPreference,
    learningPreference,
  };
}
