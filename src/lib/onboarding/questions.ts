import type { Question } from "./types";

/**
 * 固定题库（THE BEGINNING）
 *
 * 核心题目按 11 个维度顺序展示；分支追问题由 branches.ts 的规则在命中后追加。
 * 选项文案面向新用户，语气克制、不做价值评判。
 */

export const CORE_QUESTIONS: Question[] = [
  // 1. 人生阶段
  {
    key: "stage",
    dimension: "stage",
    prompt: "你现在处在人生的哪个阶段？",
    type: "single",
    options: [
      { value: "student", label: "在校学生" },
      { value: "early_career", label: "职场新人" },
      { value: "employed", label: "在职发展" },
      { value: "freelancer", label: "自由职业" },
      { value: "transition", label: "职业转型" },
      { value: "exploring", label: "待业与探索" },
      { value: "founder", label: "创业起步" },
    ],
  },

  // 2. 基础身份
  {
    key: "name",
    dimension: "identity",
    prompt: "希望系统怎么称呼你？",
    hint: "会显示在档案与任务中，之后可随时修改。",
    type: "text",
    skippable: true,
  },
  {
    key: "gender",
    dimension: "identity",
    prompt: "你的性别是？（可选）",
    type: "single",
    skippable: true,
    options: [
      { value: "female", label: "女" },
      { value: "male", label: "男" },
      { value: "other", label: "其他" },
      { value: "undisclosed", label: "不愿透露" },
    ],
  },
  {
    key: "location",
    dimension: "identity",
    prompt: "你目前在哪个城市？（可选）",
    type: "text",
    skippable: true,
  },

  // 3. 职业与工作状态
  {
    key: "work_status",
    dimension: "career",
    prompt: "目前的工作状态更接近哪一种？",
    type: "single",
    options: [
      { value: "fulltime", label: "全职在职" },
      { value: "freelance", label: "自由职业 / 接单" },
      { value: "founder", label: "创业" },
      { value: "job_hunting", label: "求职中" },
      { value: "student", label: "在校学习" },
      { value: "transition", label: "过渡期休整" },
    ],
  },

  // 4. 性格与行为偏好（六维计分题）
  {
    key: "trait_autonomy",
    dimension: "trait",
    prompt: "安排自己的人生路径，你更希望？",
    type: "single",
    options: [
      { value: "self_directed", label: "完全自己决定，自己负责", score: { autonomy: 2 } },
      { value: "self_with_advice", label: "自己定方向，需要外部建议", score: { autonomy: 1 } },
      { value: "follow_path", label: "跟着成熟路径走更安心", score: { autonomy: -1 } },
      { value: "follow_arranged", label: "希望别人替我安排好", score: { autonomy: -2 } },
    ],
  },
  {
    key: "trait_plan",
    dimension: "trait",
    prompt: "安排一周的事情，你更倾向？",
    type: "single",
    options: [
      { value: "planned", label: "提前排好计划，按计划执行", score: { planning: 2 } },
      { value: "loose_plan", label: "有大致方向，保留弹性", score: { planning: 1 } },
      { value: "ad_hoc", label: "走一步看一步，很少规划", score: { planning: -1 } },
      { value: "disrupted", label: "计划被打乱后就容易放弃", score: { planning: -2 } },
    ],
  },
  {
    key: "trait_explore",
    dimension: "trait",
    prompt: "面对新机会，你通常？",
    type: "single",
    options: [
      { value: "try_many", label: "主动尝试多种新方向", score: { exploration: 2 } },
      { value: "dig_interest", label: "遇到感兴趣的会深入了解", score: { exploration: 1 } },
      { value: "deepen_familiar", label: "更愿意深耕熟悉领域", score: { exploration: -1 } },
      { value: "avoid_new", label: "很少接触新事物", score: { exploration: -2 } },
    ],
  },
  {
    key: "trait_decision",
    dimension: "trait",
    prompt: "面对一个重要选择，你更接近？",
    type: "single",
    options: [
      { value: "decisive", label: "凭直觉快速定，再边走边调", score: { decision: 2 } },
      { value: "consult", label: "先问信任的人意见再决定", score: { decision: 0 } },
      { value: "research", label: "先收集足够信息再拍板", score: { decision: 1 } },
      { value: "avoid", label: "尽量拖延，拖到最后再定", score: { decision: -1 } },
    ],
  },
  {
    key: "trait_learning",
    dimension: "trait",
    prompt: "吸收一项新技能时，你更习惯？",
    type: "single",
    options: [
      { value: "learn_by_doing", label: "边做边学，在项目里练", score: { learning: 2 } },
      { value: "learn_theory", label: "系统学习理论框架", score: { learning: 1 } },
      { value: "copy_experience", label: "找过来人经验直接套用", score: { learning: 0 } },
      { value: "need_push", label: "需要被督促才学得动", score: { learning: -1 } },
    ],
  },
  {
    key: "trait_drive",
    dimension: "trait",
    prompt: "推动你持续行动的主要是？",
    type: "single",
    options: [
      { value: "intrinsic", label: "内在目标驱动，自驱完成", score: { drive: 2 } },
      { value: "external_reward", label: "被外部反馈和奖励推着走", score: { drive: 1 } },
      { value: "responsibility", label: "靠责任和承诺维持", score: { drive: 0 } },
      { value: "need_pressure", label: "经常拖延，需要外部压力", score: { drive: -1 } },
    ],
  },

  // 5. 当前能力与技能
  {
    key: "skills",
    dimension: "skill",
    prompt: "你目前最突出，或最想打磨的技能有哪些？（可多选）",
    type: "multi",
    options: [
      { value: "content", label: "内容创作 / 编导" },
      { value: "visual", label: "视觉剪辑 / 拍摄" },
      { value: "product", label: "产品设计 / 工具搭建" },
      { value: "writing", label: "写作 / 表达" },
      { value: "communication", label: "沟通 / 销售" },
      { value: "analytics", label: "数据分析" },
      { value: "craft", label: "手工 / 技艺" },
      { value: "other_skill", label: "其他" },
    ],
  },
  {
    key: "skill_level",
    dimension: "skill",
    prompt: "这些技能你目前处于什么阶段？",
    type: "single",
    skippable: true,
    options: [
      { value: "beginner", label: "入门" },
      { value: "intermediate", label: "进阶" },
      { value: "proficient", label: "熟练" },
      { value: "expert", label: "精通" },
    ],
  },

  // 6. 兴趣与探索方向
  {
    key: "interests",
    dimension: "interest",
    prompt: "平时愿意花时间探索的方向有哪些？（可多选）",
    type: "multi",
    options: [
      { value: "creation", label: "创作与作品" },
      { value: "business", label: "商业与变现" },
      { value: "health", label: "健康与身体" },
      { value: "learning", label: "学习与认知" },
      { value: "social", label: "关系与社交" },
      { value: "finance", label: "财富与秩序" },
      { value: "travel", label: "旅行与体验" },
      { value: "tech", label: "科技与工具" },
    ],
  },

  // 7. 人生价值观
  {
    key: "values",
    dimension: "value",
    prompt: "对你来说，最看重的是什么？",
    type: "single",
    options: [
      { value: "freedom", label: "自主与自由" },
      { value: "growth", label: "持续成长" },
      { value: "contribution", label: "被需要与贡献" },
      { value: "stability", label: "稳定与安全感" },
      { value: "recognition", label: "认可与影响力" },
      { value: "balance", label: "生活平衡" },
    ],
  },

  // 8. 当前生活状态
  {
    key: "balance",
    dimension: "life_state",
    prompt: "当前的生活节奏更接近？",
    type: "single",
    skippable: true,
    options: [
      { value: "steady", label: "节奏稳定，有余力" },
      { value: "busy", label: "比较忙碌，被事情推着走" },
      { value: "scattered", label: "事情零散，注意力被切碎" },
      { value: "low_energy", label: "精力偏低，需要先恢复" },
    ],
  },
  {
    key: "energy_drain",
    dimension: "life_state",
    prompt: "现阶段最消耗你的是？（可选）",
    type: "single",
    skippable: true,
    options: [
      { value: "workload", label: "工作量过大" },
      { value: "uncertainty", label: "方向不清晰" },
      { value: "relationships", label: "关系内耗" },
      { value: "habits", label: "作息与习惯" },
      { value: "money", label: "经济压力" },
      { value: "other_drain", label: "其他" },
    ],
  },

  // 9. 未来目标
  {
    key: "future_vision",
    dimension: "future",
    prompt: "一年后，你最想达成的状态是什么？",
    hint: "一两句话即可，系统会据此生成初始方向建议。",
    type: "text",
    skippable: true,
  },

  // 10. 时间与资源
  {
    key: "time_budget",
    dimension: "resource",
    prompt: "每周可自主支配的成长时间大概有多少？",
    type: "single",
    options: [
      { value: "almost_none", label: "几乎没有" },
      { value: "one_to_three", label: "1~3 小时" },
      { value: "four_to_seven", label: "4~7 小时" },
      { value: "eight_plus", label: "8 小时以上" },
    ],
  },
  {
    key: "money_budget",
    dimension: "resource",
    prompt: "为成长愿意投入的预算区间？（可选）",
    type: "single",
    skippable: true,
    options: [
      { value: "none", label: "暂不投入" },
      { value: "under_500", label: "500 元以内" },
      { value: "five_hundred_to_2k", label: "500~2000 元" },
      { value: "over_2k", label: "2000 元以上" },
    ],
  },

  // 11. 成长方式
  {
    key: "growth_style",
    dimension: "growth",
    prompt: "你更靠哪种方式吸收新东西？",
    type: "single",
    options: [
      { value: "project_based", label: "在真实项目里练出来" },
      { value: "course_based", label: "跟着课程系统学" },
      { value: "peer_based", label: "和同伴交流切磋" },
      { value: "reading_based", label: "靠阅读和复盘沉淀" },
    ],
  },
  {
    key: "accountability",
    dimension: "growth",
    prompt: "更适合怎样的推进节奏？",
    type: "single",
    options: [
      { value: "daily", label: "小步快跑，每日打卡" },
      { value: "weekly", label: "按周复盘，阶段推进" },
      { value: "self_paced", label: "按自己节奏，弹性安排" },
      { value: "coached", label: "需要有人定期督促" },
    ],
  },
];

/** 分支追问题库（不进入核心序列，命中规则后追加） */
export const FOLLOW_UP_QUESTIONS: Question[] = [
  // 学生分支
  {
    key: "student_major",
    dimension: "career",
    prompt: "你的专业或主要学习方向是？",
    type: "text",
    skippable: true,
  },
  {
    key: "student_goal",
    dimension: "career",
    prompt: "学业上近期最想达成的目标？",
    type: "text",
    skippable: true,
  },
  // 在职分支
  {
    key: "employed_role",
    dimension: "career",
    prompt: "你的岗位或所在行业是？",
    type: "text",
    skippable: true,
  },
  {
    key: "employed_goal",
    dimension: "career",
    prompt: "职场上近期最想推进的一件事？",
    type: "text",
    skippable: true,
  },
  // 自由职业分支
  {
    key: "freelance_source",
    dimension: "career",
    prompt: "目前业务或客户主要来自哪里？",
    type: "text",
    skippable: true,
  },
  {
    key: "freelance_goal",
    dimension: "career",
    prompt: "自由职业阶段最想解决的问题？",
    type: "text",
    skippable: true,
  },
  // 转型分支
  {
    key: "transition_target",
    dimension: "career",
    prompt: "你想转入的方向是？",
    type: "text",
    skippable: true,
  },
  {
    key: "transition_concern",
    dimension: "career",
    prompt: "过渡期最担心的是什么？",
    type: "text",
    skippable: true,
  },
];

export const QUESTION_MAP: Record<string, Question> = Object.fromEntries(
  [...CORE_QUESTIONS, ...FOLLOW_UP_QUESTIONS].map((q) => [q.key, q]),
);
