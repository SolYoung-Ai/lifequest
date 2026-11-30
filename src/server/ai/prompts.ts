import type { AiCapability } from "@/lib/ai/domain";
import type { AiMessage } from "./provider";

/**
 * AI 提示词与上下文组装。
 *
 * 数据最小化：传入模型的内容仅为完成当前能力所需的字段；
 * 不传用户 id、联系方式、账号标识，也不附带与本能力无关的记录。
 */

export interface AiContext {
  profile: {
    displayName: string;
    personaTitle: string | null;
    values: string | null;
    bio: string | null;
  };
  existingGoals: { title: string; status: string; tier: string }[];
  existingSkills: { name: string; state: string; level: number }[];
  recentGuides: { title: string }[];
  recentEvents: { title: string }[];
}

const SYSTEM_BASE = [
  "你是 LIFEQUEST 个人成长系统的 AI 向导，服务于一位中文用户。",
  "输出必须是合法 JSON，不要使用 Markdown 代码块，不要输出 JSON 以外的解释文字。",
  "你给出的所有目标、技能、任务、攻略都只是草稿建议；不得替用户做最终决定。",
  "只能依据用户提供的信息展开，不要虚构用户的经历、成就或数据。",
  "语言简洁、具体、可执行，避免空泛口号。",
].join(" ");

const SCHEMA_HINTS: Record<AiCapability, string> = {
  persona_explain:
    '返回 {"summary": string, "highlights": string[]}；summary 为 120 字以内的画像解读，highlights 为 3-5 条优势或关注点。',
  goal_breakdown:
    '返回 {"goals": [{title, description, tier, priority, successCriteria}], "quests": [{title, description, type, difficulty, priority, xpReward}]}；tier 取值 vision/long_term/milestone/action；type 取值 main/side/daily/challenge/boss；difficulty 取值 easy/normal/hard；priority 为 1-5 整数；xpReward 为 5-500 整数。',
  skill_advice:
    '返回 {"items": [{name, category, description}]}；name 为技能名，category 为领域标签，description 为练习方向。',
  guide_digest:
    '返回 {"draft": {title, scenario, category, summary, steps: string[]}}；category 取值 career/skill/finance/health/relationship/productivity/life/other；steps 为 3-6 条行动步骤。',
};

function contextBlock(capability: AiCapability, ctx: AiContext): string {
  switch (capability) {
    case "persona_explain":
      return `当前画像（仅用于解释画像）：${JSON.stringify({
        displayName: ctx.profile.displayName,
        personaTitle: ctx.profile.personaTitle,
        values: ctx.profile.values,
        bio: ctx.profile.bio,
      })}`;
    case "goal_breakdown":
      return `已有目标（仅避免重复提议）：${JSON.stringify(ctx.existingGoals)}`;
    case "skill_advice":
      return `已有技能（仅避免重复提议）：${JSON.stringify(ctx.existingSkills)}`;
    case "guide_digest":
      return `近期攻略标题：${JSON.stringify(ctx.recentGuides)}；近期人生事件标题：${JSON.stringify(ctx.recentEvents)}`;
    default:
      return "";
  }
}

export function buildMessages(
  capability: AiCapability,
  userInput: string,
  ctx: AiContext,
): AiMessage[] {
  const system = `${SYSTEM_BASE}\n输出结构：${SCHEMA_HINTS[capability]}`;
  const user = [contextBlock(capability, ctx), `用户补充：${userInput.trim() || "（无补充）"}`, "请按上述 JSON 结构给出草稿建议。"]
    .filter(Boolean)
    .join("\n");
  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}
