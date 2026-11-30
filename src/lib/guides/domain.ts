/**
 * GUIDES 人生攻略领域模型（纯类型与静态文案，不含数据读写）。
 *
 * 攻略承载：标题、适用场景、核心内容、操作步骤、踩坑记录、经验总结、相关资源、
 * 标签、分类、搜索、草稿 / 发布状态；并可关联目标、技能、任务、成就、人生事件。
 * 正文与步骤以 TipTap JSON 落库；图片走 Supabase Storage，私人内容按 owner 隔离。
 */

export const GUIDE_CATEGORIES = [
  "career",
  "skill",
  "finance",
  "health",
  "relationship",
  "productivity",
  "life",
  "other",
] as const;
export type GuideCategory = (typeof GUIDE_CATEGORIES)[number];

export const GUIDE_CATEGORY_LABEL: Record<GuideCategory, string> = {
  career: "职业成长",
  skill: "技能提升",
  finance: "财务健康",
  health: "身心状态",
  relationship: "关系联结",
  productivity: "效率方法",
  life: "生活方式",
  other: "其他",
};

export const GUIDE_STATUSES = ["draft", "published"] as const;
export type GuideStatus = (typeof GUIDE_STATUSES)[number];

export const GUIDE_STATUS_LABEL: Record<GuideStatus, string> = {
  draft: "草稿",
  published: "已发布",
};

/** 攻略 / 存档可关联的业务对象类型。 */
export type RelatedTargetType = "goal" | "skill" | "quest" | "achievement" | "life_event";

export interface GuideRelation {
  type: RelatedTargetType;
  id: string;
  title: string;
}

/** 服务端组装后下发的攻略行。 */
export interface GuideDTO {
  id: string;
  title: string;
  scenario: string | null;
  coreContent: Record<string, unknown> | null;
  steps: Record<string, unknown> | null;
  pitfalls: string | null;
  summary: string | null;
  resources: string[];
  category: GuideCategory;
  tags: string[];
  coverUrl: string | null;
  publishStatus: GuideStatus;
  createdAt: string;
  updatedAt: string;
  relations: GuideRelation[];
  attachments: { id: string; url: string; caption: string | null }[];
}

/** 攻略表单入参（标签 / 资源为逗号分隔字符串，服务端拆分）。 */
export interface GuideFormInput {
  title: string;
  scenario: string;
  coreContent: Record<string, unknown> | null;
  steps: Record<string, unknown> | null;
  pitfalls: string;
  summary: string;
  resources: string;
  category: GuideCategory;
  tags: string;
  coverUrl: string;
  publishStatus: GuideStatus;
  linked: Record<RelatedTargetType, string[]>;
}

export interface GuideOption {
  id: string;
  title: string;
}

export interface GuideBoardDTO {
  guides: GuideDTO[];
  goals: GuideOption[];
  skills: GuideOption[];
  quests: GuideOption[];
  achievements: GuideOption[];
  events: GuideOption[];
}
