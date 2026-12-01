import { resolveFollowUpKeys } from "./branches";
import { CORE_QUESTIONS, QUESTION_MAP } from "./questions";
import { computeBehaviorReport } from "./scoring";
import type {
  AnswerMap,
  DraftGoal,
  DraftSkill,
  OnboardingDraft,
} from "./types";

/** 完整可见题目序列：核心题 + 命中分支的追问题（去重、保持顺序） */
export function buildQuestionSequence(answers: AnswerMap): string[] {
  const core = CORE_QUESTIONS.map((q) => q.key);
  const followUps = resolveFollowUpKeys(answers);
  return [...core, ...followUps];
}

/** 读取某题选项文案 */
export function optionLabel(questionKey: string, value: string): string {
  const question = QUESTION_MAP[questionKey];
  return question?.options?.find((o) => o.value === value)?.label ?? value;
}

function singleText(answers: AnswerMap, key: string): string {
  const v = answers[key];
  if (typeof v === "string") return v;
  if (v && typeof v === "object" && !Array.isArray(v) && v.text) return v.text;
  return "";
}

function multiValues(answers: AnswerMap, key: string): string[] {
  const v = answers[key];
  if (Array.isArray(v)) return v;
  if (typeof v === "string") return v ? [v] : [];
  return [];
}

const WORK_STATUS_LABEL: Record<string, string> = {
  fulltime: "全职在职",
  freelance: "自由职业",
  founder: "创业",
  job_hunting: "求职中",
  student: "在校学习",
  transition: "过渡期休整",
};

const SKILL_CATALOG: Record<string, { category: string; description: string }> = {
  content: { category: "创作", description: "选题、脚本与内容编导能力" },
  visual: { category: "影像", description: "拍摄、剪辑与视觉成片能力" },
  product: { category: "产品", description: "工具设计与产品搭建能力" },
  writing: { category: "表达", description: "书面与口头表达能力" },
  communication: { category: "商务", description: "沟通、对接与销售能力" },
  analytics: { category: "分析", description: "数据整理与分析能力" },
  craft: { category: "技艺", description: "手工与实操技艺" },
  other_skill: { category: "其他", description: "待进一步明确的个人技能" },
};

/**
 * 规则化生成初始档案与建议（确定性、无外部 AI 依赖）。
 * 产出仅进入预览态；用户确认后才由本地服务层落库。
 */
export function generateDraft(answers: AnswerMap): OnboardingDraft {
  const displayName = singleText(answers, "name") || "冒险家";
  const location = singleText(answers, "location");
  const workStatus = singleText(answers, "work_status");
  const occupation = WORK_STATUS_LABEL[workStatus] ?? "";
  const lifeVision = singleText(answers, "future_vision");

  const values = multiValues(answers, "values").map((v) =>
    optionLabel("values", v),
  );

  const personaTitle = derivePersonaTitle(answers);

  const bioParts: string[] = [];
  if (occupation) bioParts.push(`当前处于${occupation}状态`);
  if (lifeVision) bioParts.push(`近期方向：${lifeVision}`);
  const bio = bioParts.join("；") || "正在探索自己的长期经营方式。";

  const behavior = computeBehaviorReport(answers);

  const skillSuggestions: DraftSkill[] = multiValues(answers, "skills").map(
    (value) => {
      const catalog = SKILL_CATALOG[value] ?? SKILL_CATALOG.other_skill;
      return {
        name: optionLabel("skills", value),
        category: catalog.category,
        description: catalog.description,
      };
    },
  );

  const directionSuggestions: string[] = [];
  const interests = multiValues(answers, "interests").map((v) =>
    optionLabel("interests", v),
  );
  if (interests.length > 0) directionSuggestions.push(`围绕兴趣方向（${interests.join("、")}）积累可展示的作品`);
  if (values.length > 0) directionSuggestions.push(`以「${values.join("、")}」为优先级做取舍`);
  if (directionSuggestions.length === 0) {
    directionSuggestions.push("先明确一个可在一年内验证的成长方向");
  }

  const goalSuggestions: DraftGoal[] = buildGoalSuggestions(answers);

  return {
    profile: {
      displayName,
      personaTitle,
      location,
      occupation,
      bio,
      lifeVision,
      values,
    },
    behavior,
    skillSuggestions,
    directionSuggestions,
    goalSuggestions,
  };
}

function derivePersonaTitle(answers: AnswerMap): string {
  const stage = singleText(answers, "stage");
  const titleByStage: Record<string, string> = {
    student: "在校探索者",
    early_career: "职场新旅人",
    employed: "在职进阶者",
    freelancer: "独立实践者",
    transition: "转型探索者",
    exploring: "方向探索者",
    founder: "创业起步者",
  };
  return titleByStage[stage] ?? "人生经营者";
}

function buildGoalSuggestions(answers: AnswerMap): DraftGoal[] {
  const goals: DraftGoal[] = [];
  const skills = multiValues(answers, "skills");
  if (skills.length > 0) {
    goals.push({
      title: `打磨「${optionLabel("skills", skills[0])}」的一项可展示成果`,
      description: "围绕所选技能产出一个小作品或案例，作为阶段起点。",
      horizon: "short",
    });
  }
  const vision = singleText(answers, "future_vision");
  if (vision) {
    goals.push({
      title: "把一年后的状态拆成可执行的阶段目标",
      description: `围绕愿景「${vision}」拆解近期、中期节点。`,
      horizon: "medium",
    });
  }
  goals.push({
    title: "建立稳定的周复盘节奏",
    description: "每周固定时间回顾进展、调整计划，沉淀经验记录。",
    horizon: "short",
  });
  return goals.slice(0, 3);
}
