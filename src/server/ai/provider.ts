import type { AiErrorReason } from "@/lib/ai/domain";

/**
 * 统一 AI Provider 适配层。
 *
 * 设计约束：
 *  - 仅在服务端读取环境变量，密钥不下发前端；
 *  - 业务页面只依赖 invokeAi 这一个入口，切换厂商只改 env（AI_PROVIDER / AI_API_BASE /
 *    AI_API_KEY / AI_MODEL_PRIMARY），不需要重写业务页面；
 *  - 兼容 OpenAI 风格 /chat/completions 协议；
 *  - 超时、限流、余额不足、鉴权失败、网络错误统一分类为 AiErrorReason。
 */

export interface AiMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export type AiInvokeResult =
  | { ok: true; provider: string; text: string; model: string; tokens: number }
  | { ok: false; reason: AiErrorReason; message: string };

interface AiConfig {
  provider: string;
  apiBase: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
}

function getConfig(): AiConfig {
  return {
    provider: process.env.AI_PROVIDER ?? "openai_compatible",
    apiBase: (process.env.AI_API_BASE ?? "").replace(/\/+$/, ""),
    apiKey: process.env.AI_API_KEY ?? "",
    model: process.env.AI_MODEL_PRIMARY ?? "",
    timeoutMs: Number(process.env.AI_TIMEOUT_MS ?? 20000),
  };
}

/** 服务端判断 AI 是否已配置；前端据此展示不可用态，不影响其他模块。 */
export function isAiConfigured(): boolean {
  const cfg = getConfig();
  return Boolean(cfg.apiKey && cfg.apiBase && cfg.model);
}

const FRIENDLY_MESSAGES: Record<Exclude<AiErrorReason, "auth">, string> = {
  unavailable: "AI 助手暂未配置或授权不可用，其他功能不受影响。",
  timeout: "AI 响应超时，请稍后重试。",
  rate_limit: "AI 服务繁忙（触发限流），请稍后再试。",
  balance: "AI 账户余额不足，请补充额度后再试。",
  format: "AI 返回内容格式异常，请重试。",
  unknown: "AI 服务暂时不可用，请稍后重试。",
};

function classifyStatus(status: number): AiErrorReason {
  if (status === 429) return "rate_limit";
  if (status === 402) return "balance";
  if (status === 401 || status === 403) return "unavailable";
  return "unknown";
}

export async function invokeAi(messages: AiMessage[]): Promise<AiInvokeResult> {
  const cfg = getConfig();

  if (!cfg.apiKey || !cfg.apiBase || !cfg.model) {
    return { ok: false, reason: "unavailable", message: FRIENDLY_MESSAGES.unavailable };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

  try {
    const response = await fetch(`${cfg.apiBase}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        messages,
        temperature: 0.4,
        max_tokens: 1200,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const reason = classifyStatus(response.status);
      return { ok: false, reason, message: FRIENDLY_MESSAGES[reason as Exclude<AiErrorReason, "auth">] };
    }

    const payload = await response.json();
    const content: unknown = payload?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      return { ok: false, reason: "format", message: FRIENDLY_MESSAGES.format };
    }
    const tokens: number = Number(payload?.usage?.total_tokens ?? 0) || 0;

    return { ok: true, provider: cfg.provider, text: content, model: cfg.model, tokens };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, reason: "timeout", message: FRIENDLY_MESSAGES.timeout };
    }
    return { ok: false, reason: "unknown", message: FRIENDLY_MESSAGES.unknown };
  } finally {
    clearTimeout(timer);
  }
}
