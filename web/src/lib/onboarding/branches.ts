import type { AnswerMap, BranchRule } from "./types";

/**
 * 条件分支规则
 * 触发条件固定、可追溯；AI 不参与生成分支题目。
 * 主触发题：work_status（工作状态）；stage（人生阶段）作为补充触发。
 */
export const BRANCH_RULES: BranchRule[] = [
  // 学生分支
  {
    questionKey: "work_status",
    matchValue: "student",
    branch: "student",
    followUpKeys: ["student_major", "student_goal"],
  },
  // 在职分支
  {
    questionKey: "work_status",
    matchValue: "fulltime",
    branch: "employed",
    followUpKeys: ["employed_role", "employed_goal"],
  },
  // 自由职业分支
  {
    questionKey: "work_status",
    matchValue: "freelance",
    branch: "freelancer",
    followUpKeys: ["freelance_source", "freelance_goal"],
  },
  // 职业转型分支
  {
    questionKey: "work_status",
    matchValue: "transition",
    branch: "transition",
    followUpKeys: ["transition_target", "transition_concern"],
  },
];

/** 读取单选答案的工具 */
function singleValue(answers: AnswerMap, key: string): string | null {
  const v = answers[key];
  if (typeof v === "string") return v;
  if (v && typeof v === "object" && "text" in v) return v.text ?? null;
  return null;
}

/**
 * 根据已填答案解析需要追加的追问题目键（保持规则顺序、去重）。
 * 纯函数，可在前端与服务端复用。
 */
export function resolveFollowUpKeys(answers: AnswerMap): string[] {
  const matched: string[] = [];
  for (const rule of BRANCH_RULES) {
    if (singleValue(answers, rule.questionKey) === rule.matchValue) {
      for (const key of rule.followUpKeys) {
        if (!matched.includes(key)) matched.push(key);
      }
    }
  }
  return matched;
}

/** 命中的分支标识（用于展示与埋点），未命中返回 null */
export function resolveBranch(answers: AnswerMap): BranchRule["branch"] | null {
  for (const rule of BRANCH_RULES) {
    if (singleValue(answers, rule.questionKey) === rule.matchValue) {
      return rule.branch;
    }
  }
  return null;
}
