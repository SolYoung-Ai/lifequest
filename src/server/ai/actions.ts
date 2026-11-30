"use server";

import { createSupabaseServer } from "@/server/supabase/server";
import { invokeAi, isAiConfigured, type AiMessage } from "./provider";
import { buildMessages, type AiContext } from "./prompts";
import {
  validateProposal,
  type AiActionResult,
  type AiCapability,
} from "@/lib/ai/domain";

/**
 * AI GUIDE 服务端动作。
 *
 * 安全与边界：
 *  - 先鉴权，再按能力读取本人最小必要字段；
 *  - 模型输出仅为草稿，本动作不写入任何业务表（目标 / 技能 / 任务 / 攻略）；
 *  - 草稿需用户在前端确认后，再走既有业务创建动作落库；
 *  - 调用过程写入 ai_records 留痕；AI 故障不影响其他模块。
 */

async function loadContext(
  supabase: Awaited<ReturnType<typeof createSupabaseServer>>,
  userId: string,
): Promise<AiContext> {
  const [profileRes, goalRes, skillRes, guideRes, eventRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, persona_title, values, bio")
      .eq("id", userId)
      .single(),
    supabase.from("goals").select("title, status, category").eq("user_id", userId),
    supabase.from("skills").select("name, state, level").eq("user_id", userId),
    supabase.from("guides").select("title").eq("created_by", userId).limit(10),
    supabase.from("life_events").select("title").eq("user_id", userId).limit(10),
  ]);

  const profile = profileRes.data ?? null;
  return {
    profile: {
      displayName: profile?.display_name ?? "",
      personaTitle: profile?.persona_title ?? null,
      values: profile?.values ?? null,
      bio: profile?.bio ?? null,
    },
    existingGoals: (goalRes.data ?? []).map((g) => ({
      title: g.title as string,
      status: g.status as string,
      tier: g.category as string,
    })),
    existingSkills: (skillRes.data ?? []).map((s) => ({
      name: s.name as string,
      state: s.state as string,
      level: s.level as number,
    })),
    recentGuides: (guideRes.data ?? []).map((g) => ({ title: g.title as string })),
    recentEvents: (eventRes.data ?? []).map((e) => ({ title: e.title as string })),
  };
}

async function recordAiCall(
  supabase: Awaited<ReturnType<typeof createSupabaseServer>>,
  userId: string,
  record: {
    purpose: string;
    provider?: string;
    model?: string;
    messages: AiMessage[];
    tokens: number;
    status: "active" | "error";
    detail?: string;
  },
): Promise<void> {
  await supabase.from("ai_records").insert({
    user_id: userId,
    purpose: record.purpose,
    provider: record.provider ?? null,
    model: record.model ?? null,
    messages: record.detail ? { messages: record.messages, detail: record.detail } : record.messages,
    tokens_used: record.tokens,
    status: record.status,
  });
}

/** 从模型文本中提取 JSON 对象，容忍代码块与前后缀解释文字。 */
function parseJson(text: string): unknown {
  const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("invalid json");
  return JSON.parse(cleaned.slice(start, end + 1));
}

export async function runAiGuideAction(
  capability: AiCapability,
  userInput: string,
): Promise<AiActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, reason: "auth", message: "登录状态已失效，请重新登录。" };

  const input = userInput.trim().slice(0, 1000);

  if (!isAiConfigured()) {
    return { ok: false, reason: "unavailable", message: "AI 助手暂未配置，当前不影响其他模块使用。" };
  }

  const ctx = await loadContext(supabase, user.id);
  const messages = buildMessages(capability, input, ctx);
  const result = await invokeAi(messages);

  if (!result.ok) {
    await recordAiCall(supabase, user.id, {
      purpose: capability,
      messages,
      tokens: 0,
      status: "error",
      detail: result.reason,
    });
    return { ok: false, reason: result.reason, message: result.message };
  }

  let parsed: unknown;
  try {
    parsed = parseJson(result.text);
  } catch {
    await recordAiCall(supabase, user.id, {
      purpose: capability,
      provider: result.provider,
      model: result.model,
      messages,
      tokens: result.tokens,
      status: "error",
      detail: "format",
    });
    return { ok: false, reason: "format", message: "AI 返回内容格式异常，请重试。" };
  }

  const proposal = validateProposal(capability, parsed);
  if (!proposal) {
    await recordAiCall(supabase, user.id, {
      purpose: capability,
      provider: result.provider,
      model: result.model,
      messages,
      tokens: result.tokens,
      status: "error",
      detail: "validation",
    });
    return { ok: false, reason: "format", message: "AI 返回内容不符合预期结构，请重试。" };
  }

  await recordAiCall(supabase, user.id, {
    purpose: capability,
    provider: result.provider,
    model: result.model,
    messages,
    tokens: result.tokens,
    status: "active",
  });

  return { ok: true, proposal, provider: result.provider, model: result.model };
}
