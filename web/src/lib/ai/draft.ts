/**
 * AI LIFE GUIDE 草稿领域模型（纯类型 + 规则，不含读写）。
 *
 * 安全边界：
 * - AI 只能读取页面主动传入、用户已授权的必要数据摘要；
 * - AI 产出的任务 / 目标 / 技能 / 事件建议先成为 pending 草稿，
 *   只有用户在界面确认后才写入本地业务表；
 * - 草稿通道不提供钱包 / 金币 / 经验 / 任务完成状态的写入入口。
 */
import type { AiDraftFeature, AiDraftKind, AiDraftPayload } from "@/storage/db";

export interface DraftFeatureMeta {
  key: AiDraftFeature;
  label: string;
  /** 该特性产出的草稿类型；复盘类不落业务表。 */
  draftKind: AiDraftKind | null;
  prompt: string;
}

export const DRAFT_FEATURES: DraftFeatureMeta[] = [
  {
    key: "today_suggest",
    label: "今日任务建议",
    draftKind: "quest",
    prompt: "基于我当前进行中的目标与任务，给出 1 件今天最值得完成的小事，直接给出可执行任务。",
  },
  {
    key: "goal_breakdown",
    label: "人生目标拆解",
    draftKind: "goal",
    prompt: "帮我把当前长期目标拆成一个更清晰、可推进的阶段性目标，给出标题与一句说明。",
  },
  {
    key: "stagnation_reminder",
    label: "目标停滞提醒",
    draftKind: "quest",
    prompt: "根据我长时间没有推进的目标，给出 1 个打破停滞的具体小动作。",
  },
  {
    key: "skill_advice",
    label: "技能成长建议",
    draftKind: "skill",
    prompt: "结合我现有技能，推荐 1 个下一步值得投入的技能方向，给出名称与类别。",
  },
  {
    key: "weekly_review",
    label: "每周复盘",
    draftKind: null,
    prompt: "基于我本周完成的任务、经验与事件，做一份简洁的周复盘总结。",
  },
  {
    key: "monthly_report",
    label: "月度报告",
    draftKind: null,
    prompt: "基于我本月的目标、任务、技能与收支概况，做一份简洁的月度成长报告。",
  },
];

export const FEATURE_MAP: Record<AiDraftFeature, DraftFeatureMeta> = Object.fromEntries(
  DRAFT_FEATURES.map((f) => [f.key, f]),
) as Record<AiDraftFeature, DraftFeatureMeta>;

/** 从 AI 返回文本宽松解析出候选草稿负载：首行为标题，其余为说明。 */
export function parseDraftPayload(text: string, kind: AiDraftKind): AiDraftPayload {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-•*\d.)、\s]+/, "").trim())
    .filter(Boolean);
  const title = (lines[0] ?? "").slice(0, 60);
  const description = (lines.slice(1).join(" ") ?? "").slice(0, 240);
  const payload: AiDraftPayload = { title, description };
  if (kind === "skill") payload.category = "自定义";
  return payload;
}

/** 草稿标题是否可用（空标题不入草稿）。 */
export function draftPayloadValid(payload: AiDraftPayload): boolean {
  return Boolean(payload.title && payload.title.trim());
}
