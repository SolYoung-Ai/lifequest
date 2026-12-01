/**
 * 本地 AI 调用通道（可替换）。
 *
 * 网站版由浏览器直连 OpenAI 兼容 `/chat/completions`；不经过任何转发代理。
 * 阶段二打包桌面版后，可在此处替换为 Tauri 原生 HTTP 通道以规避浏览器 CORS。
 * 业务页面只依赖 `chatCompletion` 这一个入口，切换厂商不改页面。
 */

export interface AiMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export type AiErrorReason =
  | "unavailable"
  | "timeout"
  | "rate_limit"
  | "balance"
  | "format"
  | "unknown";

export type AiInvokeResult =
  | { ok: true; provider: string; text: string; model: string; tokens: number }
  | { ok: false; reason: AiErrorReason; message: string };

export interface AiClientConfig {
  aiBaseUrl: string;
  aiModel: string;
  aiApiKey: string;
}

const FRIENDLY_MESSAGES: Record<AiErrorReason, string> = {
  unavailable: "AI 助手暂未配置或授权不可用，其他功能不受影响。",
  timeout: "AI 响应超时，请稍后重试。",
  rate_limit: "AI 服务繁忙（触发限流），请稍后再试。",
  balance: "AI 账户余额不足，请补充额度后再试。",
  format: "AI 返回内容格式异常，请重试。",
  unknown: "AI 服务暂时不可用（可能是跨域限制或网络问题），请稍后重试。",
};

function classifyStatus(status: number): AiErrorReason {
  if (status === 429) return "rate_limit";
  if (status === 402) return "balance";
  if (status === 401 || status === 403) return "unavailable";
  return "unknown";
}

/** 判断本地配置是否完整。 */
export function isAiConfigured(cfg: AiClientConfig): boolean {
  return Boolean(cfg.aiApiKey.trim() && cfg.aiBaseUrl.trim() && cfg.aiModel.trim());
}

export async function chatCompletion(
  cfg: AiClientConfig,
  messages: AiMessage[],
  timeoutMs = 20000,
): Promise<AiInvokeResult> {
  if (!isAiConfigured(cfg)) {
    return { ok: false, reason: "unavailable", message: FRIENDLY_MESSAGES.unavailable };
  }

  const base = cfg.aiBaseUrl.replace(/\/+$/, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.aiApiKey}`,
      },
      body: JSON.stringify({
        model: cfg.aiModel,
        messages,
        temperature: 0.4,
        max_tokens: 1200,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const reason = classifyStatus(response.status);
      return { ok: false, reason, message: FRIENDLY_MESSAGES[reason] };
    }

    const payload = await response.json();
    const content: unknown = payload?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      return { ok: false, reason: "format", message: FRIENDLY_MESSAGES.format };
    }
    const tokens: number = Number(payload?.usage?.total_tokens ?? 0) || 0;

    return { ok: true, provider: "openai_compatible", text: content, model: cfg.aiModel, tokens };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, reason: "timeout", message: FRIENDLY_MESSAGES.timeout };
    }
    return { ok: false, reason: "unknown", message: FRIENDLY_MESSAGES.unknown };
  } finally {
    clearTimeout(timer);
  }
}
