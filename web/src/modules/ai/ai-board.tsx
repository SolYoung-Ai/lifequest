import { useEffect, useRef, useState } from "react";
import { Bot, Send, Settings2, AlertTriangle } from "lucide-react";
import { getSettings, recordAiCall, type AppSettings } from "@/storage/services";
import { chatCompletion, isAiConfigured, type AiMessage } from "@/lib/ai/client";
import { Button, Card, CardBody, EmptyState, Input } from "@/components/ui";
import { navigate } from "@/lib/router";

interface ChatLine {
  role: "user" | "assistant";
  content: string;
}

export function AiBoard() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [messages, setMessages] = useState<ChatLine[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void getSettings().then(setSettings);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pending]);

  if (!settings) return null;

  const configured = isAiConfigured(settings);

  async function handleSend() {
    const cfg = settings;
    const text = input.trim();
    if (!text || pending || !cfg) return;
    if (!isAiConfigured(cfg)) return;

    const nextMessages: AiMessage[] = [
      { role: "system", content: "你是 LifeQuest 的人生规划助手，回答简洁、务实、鼓励行动。" },
      ...messages.map((m) => ({ role: m.role, content: m.content }) as AiMessage),
      { role: "user", content: text },
    ];

    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setInput("");
    setPending(true);
    setError(null);

    const result = await chatCompletion(cfg, nextMessages);
    setPending(false);

    if (result.ok) {
      setMessages((prev) => [...prev, { role: "assistant", content: result.text }]);
      await recordAiCall({
        purpose: "chat",
        provider: result.provider,
        model: result.model,
        tokensUsed: result.tokens,
        status: "ok",
        detail: null,
      });
    } else {
      setError(result.message);
      await recordAiCall({
        purpose: "chat",
        provider: null,
        model: cfg.aiModel || null,
        tokensUsed: 0,
        status: result.reason,
        detail: result.message,
      });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-text">AI 助手</h1>
        <p className="mt-0.5 text-xs text-muted">接入你自己的模型接口，辅助规划与复盘；密钥仅存本机。</p>
      </div>

      {!configured ? (
        <EmptyState
          icon={Bot}
          title="还没有配置 AI"
          description="前往系统设置填写兼容接口地址、模型名与 API Key，即可开始对话。"
          action={
            <Button size="sm" onClick={() => navigate("#/settings")}>
              <Settings2 className="h-4 w-4" /> 去配置
            </Button>
          }
        />
      ) : (
        <Card className="flex min-h-[420px] flex-col">
          <CardBody className="flex-1 space-y-4 overflow-y-auto">
            {messages.length === 0 && (
              <EmptyState icon={Bot} title="开始对话" description="问问目标拆解、技能规划或复盘建议。" />
            )}
            {messages.map((m, i) => (
              <div key={i} className={"flex " + (m.role === "user" ? "justify-end" : "justify-start")}>
                <div
                  className={
                    "max-w-[80%] rounded-card px-4 py-2.5 text-sm leading-relaxed " +
                    (m.role === "user" ? "bg-primary text-bg" : "bg-surface-2 text-text")
                  }
                >
                  {m.content}
                </div>
              </div>
            ))}
            {pending && (
              <div className="flex justify-start">
                <div className="rounded-card bg-surface-2 px-4 py-2.5 text-sm text-muted">思考中…</div>
              </div>
            )}
            {error && (
              <div className="flex items-start gap-2 rounded-button border border-down/30 bg-down/10 px-3 py-2 text-xs text-down">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5" />
                {error}
              </div>
            )}
            <div ref={bottomRef} />
          </CardBody>
          <div className="flex items-center gap-2 border-t border-line px-4 py-3">
            <Input
              placeholder="输入你的问题…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleSend();
              }}
            />
            <Button onClick={() => void handleSend()} loading={pending}>
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
