import { useCallback, useEffect, useState } from "react";
import { Bot, Send, Settings2, AlertTriangle, Check, X, FileText } from "lucide-react";
import {
  getSettings,
  recordAiCall,
  listAiDrafts,
  createAiDraft,
  confirmAiDraft,
  dismissAiDraft,
  type AppSettings,
} from "@/storage/services";
import { chatCompletion, isAiConfigured, type AiMessage } from "@/lib/ai/client";
import { DRAFT_FEATURES, FEATURE_MAP } from "@/lib/ai/draft";
import type { AiDraftRecord, AiDraftFeature } from "@/storage/db";
import { Button, Card, CardBody, EmptyState, Input, Badge, LoadError } from "@/components/ui";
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
  const [drafts, setDrafts] = useState<AiDraftRecord[]>([]);
  const [loadError, setLoadError] = useState(false);

  const refreshDrafts = useCallback(async () => {
    try {
      setDrafts(await listAiDrafts());
    } catch {
      setDrafts([]);
    }
  }, []);

  const reload = useCallback(async () => {
    try {
      setSettings(await getSettings());
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
    void refreshDrafts();
  }, [refreshDrafts]);

  useEffect(() => {
    void reload();
  }, [reload]);

  if (loadError) return <LoadError onRetry={reload} />;
  if (!settings) return null;

  const configured = isAiConfigured(settings);

  async function runAi(feature: AiDraftFeature | null, userText: string) {
    if (!settings) return;
    const cfg = settings;
    const prompt = feature ? FEATURE_MAP[feature].prompt : userText;
    const nextMessages: AiMessage[] = [
      { role: "system", content: "你是 LifeX 的人生规划助手，回答简洁、务实、鼓励行动。只基于用户提供的信息给建议，不臆造数据。" },
      { role: "user", content: prompt },
    ];

    setPending(true);
    setError(null);
    const result = await chatCompletion(cfg, nextMessages);
    setPending(false);

    if (result.ok) {
      setMessages((prev) => [...prev, { role: "assistant", content: result.text }]);
      await recordAiCall({
        purpose: feature ?? "chat",
        provider: result.provider,
        model: result.model,
        tokensUsed: result.tokens,
        status: "ok",
        detail: null,
      });
      if (feature) {
        const draft = await createAiDraft({ feature, prompt, text: result.text });
        if (draft) await refreshDrafts();
      }
    } else {
      setError(result.message);
      await recordAiCall({
        purpose: feature ?? "chat",
        provider: null,
        model: cfg.aiModel || null,
        tokensUsed: 0,
        status: result.reason,
        detail: result.message,
      });
    }
  }

  async function handleSend() {
    const text = input.trim();
    if (!text || pending || !configured) return;
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setInput("");
    await runAi(null, text);
  }

  async function handleFeature(feature: AiDraftFeature) {
    if (pending || !configured) return;
    await runAi(feature, FEATURE_MAP[feature].prompt);
  }

  async function handleConfirm(draftId: string) {
    await confirmAiDraft(draftId);
    await refreshDrafts();
  }

  async function handleDismiss(draftId: string) {
    await dismissAiDraft(draftId);
    await refreshDrafts();
  }

  const pendingDrafts = drafts.filter((d) => d.status === "pending");
  const historyDrafts = drafts.filter((d) => d.status !== "pending");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-text">AI 助手</h1>
        <p className="mt-0.5 text-xs text-muted">
          建议先进入草稿，由你确认后才写入目标 / 任务 / 技能；AI 不会改动钱包、金币、经验或完成状态。
        </p>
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
        <>
          {/* 能力入口 */}
          <div className="flex flex-wrap gap-2">
            {DRAFT_FEATURES.map((f) => (
              <Button key={f.key} size="sm" variant="soft" onClick={() => void handleFeature(f.key)} loading={pending}>
                <FileText className="h-3.5 w-3.5" /> {f.label}
              </Button>
            ))}
          </div>

          {/* 待确认草稿 */}
          {pendingDrafts.length > 0 && (
            <Card>
              <div className="border-b border-line px-5 py-4">
                <h3 className="text-sm font-bold text-text">待确认建议（{pendingDrafts.length}）</h3>
              </div>
              <CardBody className="space-y-3">
                {pendingDrafts.map((draft) => (
                  <DraftCard
                    key={draft.id}
                    draft={draft}
                    onConfirm={() => void handleConfirm(draft.id)}
                    onDismiss={() => void handleDismiss(draft.id)}
                  />
                ))}
              </CardBody>
            </Card>
          )}

          {/* 对话 */}
          <Card className="flex min-h-[360px] flex-col">
            <CardBody className="flex-1 space-y-4 overflow-y-auto">
              {messages.length === 0 && (
                <EmptyState icon={Bot} title="开始对话" description="问问目标拆解、技能规划或复盘建议。" />
              )}
              {messages.map((m, i) => (
                <div key={i} className={"flex " + (m.role === "user" ? "justify-end" : "justify-start")}>
                  <div
                    className={
                      "max-w-[80%] rounded-card px-4 py-2.5 text-sm leading-relaxed " +
                      (m.role === "user" ? "bg-primary text-on-primary" : "bg-surface-2 text-text")
                    }
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {pending && <div className="flex justify-start"><div className="rounded-card bg-surface-2 px-4 py-2.5 text-sm text-muted">思考中…</div></div>}
              {error && (
                <div className="flex items-start gap-2 rounded-button border border-line bg-surface-2 px-3 py-2 text-xs text-muted">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5" /> {error}
                </div>
              )}
            </CardBody>
            <div className="flex items-center gap-2 border-t border-line px-4 py-3">
              <Input
                placeholder="输入你的问题…"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") void handleSend(); }}
              />
              <Button onClick={() => void handleSend()} loading={pending}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </Card>

          {/* 已处理草稿留痕 */}
          {historyDrafts.length > 0 && (
            <Card>
              <div className="border-b border-line px-5 py-4">
                <h3 className="text-sm font-bold text-text">历史建议</h3>
              </div>
              <CardBody className="space-y-2">
                {historyDrafts.map((draft) => (
                  <div key={draft.id} className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-text">{draft.payload.title}</span>
                    <Badge tone={draft.status === "confirmed" ? "up" : "muted"}>
                      {draft.status === "confirmed" ? "已采纳" : "已忽略"}
                    </Badge>
                  </div>
                ))}
              </CardBody>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function DraftCard({
  draft,
  onConfirm,
  onDismiss,
}: {
  draft: AiDraftRecord;
  onConfirm: () => void;
  onDismiss: () => void;
}) {
  const meta = FEATURE_MAP[draft.sourceFeature];
  return (
    <div className="space-y-2 rounded-card border border-line bg-surface-2 px-4 py-3">
      <div className="flex items-center justify-between">
        <Badge tone="primary">{meta.label}</Badge>
        <span className="text-xs text-muted">{kindLabel(draft.draftKind)}</span>
      </div>
      <p className="text-sm font-bold text-text">{draft.payload.title}</p>
      {draft.payload.description && <p className="text-xs leading-relaxed text-muted">{draft.payload.description}</p>}
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={onConfirm}><Check className="h-3.5 w-3.5" /> 采纳并入库</Button>
        <Button size="sm" variant="ghost" onClick={onDismiss}><X className="h-3.5 w-3.5" /> 忽略</Button>
      </div>
    </div>
  );
}

function kindLabel(kind: AiDraftRecord["draftKind"]): string {
  switch (kind) {
    case "goal": return "目标草稿";
    case "quest": return "任务草稿";
    case "skill": return "技能草稿";
    case "event": return "事件草稿";
  }
}
