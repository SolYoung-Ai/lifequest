"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Lightbulb,
  RefreshCw,
  Send,
  Settings2,
} from "lucide-react";
import { runAiGuideAction } from "@/server/ai/actions";
import { createGoalAction } from "@/server/plan/actions";
import { createQuestAction } from "@/server/quests/actions";
import { createSkillAction } from "@/server/skills/actions";
import { createGuideAction } from "@/server/guides/actions";
import {
  AI_CAPABILITIES,
  AI_CAPABILITY_META,
  type AiCapability,
  type AiGoalDraft,
  type AiGuideDraft,
  type AiProposal,
  type AiQuestDraft,
  type AiSkillDraft,
} from "@/lib/ai/domain";
import { TIER_LABEL } from "@/lib/plan/domain";
import { DIFFICULTY_LABEL, TYPE_LABEL } from "@/lib/quests/domain";
import { GUIDE_CATEGORY_LABEL } from "@/lib/guides/domain";
import { Badge, Button, Card, CardBody, CardHeader } from "@/components/ui";

interface AiGuidePanelProps {
  configured: boolean;
}

export function AiGuidePanel({ configured }: AiGuidePanelProps) {
  const router = useRouter();
  const [capability, setCapability] = useState<AiCapability>("persona_explain");
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiProposal | null>(null);
  const [adopted, setAdopted] = useState<Set<string>>(new Set());
  const [adoptingKey, setAdoptingKey] = useState<string | null>(null);

  const meta = AI_CAPABILITY_META[capability];

  const run = async (target: AiCapability, text: string) => {
    setPending(true);
    setError(null);
    const res = await runAiGuideAction(target, text);
    setPending(false);
    if (!res.ok) {
      setResult(null);
      setError(res.message);
      return;
    }
    setResult(res.proposal);
  };

  const switchCapability = (next: AiCapability) => {
    setCapability(next);
    setResult(null);
    setError(null);
  };

  const markAdopted = (key: string) => {
    setAdopted((prev) => new Set(prev).add(key));
    router.refresh();
  };

  // ── 草稿采纳：确认后才走既有业务动作写库 ──

  const adoptGoal = async (draft: AiGoalDraft, index: number) => {
    const key = `goal:${index}`;
    setAdoptingKey(key);
    const res = await createGoalAction({
      title: draft.title,
      tier: draft.tier,
      description: draft.description,
      parentGoalId: null,
      startDate: null,
      targetDate: null,
      priority: draft.priority,
      status: "active",
      successCriteria: draft.successCriteria,
      manualProgress: 0,
      linkedQuestIds: [],
      linkedSkillIds: [],
    });
    setAdoptingKey(null);
    if (res.ok) markAdopted(key);
    else setError(res.error ?? "目标采纳失败，请稍后重试。");
  };

  const adoptQuest = async (draft: AiQuestDraft, index: number) => {
    const key = `quest:${index}`;
    setAdoptingKey(key);
    const res = await createQuestAction({
      title: draft.title,
      description: draft.description,
      type: draft.type,
      status: "open",
      difficulty: draft.difficulty,
      priority: draft.priority,
      xpReward: draft.xpReward,
      startDate: null,
      dueDate: null,
      goalId: null,
      skillId: null,
      evidence: "",
    });
    setAdoptingKey(null);
    if (res.ok) markAdopted(key);
    else setError(res.error ?? "任务采纳失败，请稍后重试。");
  };

  const adoptSkill = async (draft: AiSkillDraft, index: number) => {
    const key = `skill:${index}`;
    setAdoptingKey(key);
    const res = await createSkillAction({
      name: draft.name,
      category: draft.category,
      description: draft.description,
      parentSkillId: null,
      state: "exploring",
      learningGoal: "",
      unlockCondition: "",
      linkedQuestIds: [],
      linkedEventIds: [],
      prerequisiteIds: [],
    });
    setAdoptingKey(null);
    if (res.ok) markAdopted(key);
    else setError(res.error ?? "技能采纳失败，请稍后重试。");
  };

  const adoptGuide = async (draft: AiGuideDraft) => {
    const key = "guide:0";
    setAdoptingKey(key);
    const res = await createGuideAction({
      title: draft.title,
      scenario: draft.scenario,
      coreContent: null,
      steps: null,
      pitfalls: "",
      summary: [draft.summary, draft.steps.length > 0 ? `行动步骤：${draft.steps.join("；")}` : ""]
        .filter(Boolean)
        .join("\n"),
      resources: "",
      category: draft.category,
      tags: "",
      coverUrl: "",
      publishStatus: "draft",
      linked: { goal: [], skill: [], quest: [], achievement: [], life_event: [] },
    });
    setAdoptingKey(null);
    if (res.ok) markAdopted(key);
    else setError(res.error ?? "攻略采纳失败，请稍后重试。");
  };

  const adoptedButton = (key: string) =>
    adopted.has(key) ? (
      <Badge tone="sage">
        <CheckCircle2 className="h-3 w-3" /> 已采纳
      </Badge>
    ) : (
      <Button size="sm" variant="outline" disabled={adoptingKey === key} onClick={() => {}}>
        采纳
      </Button>
    );

  return (
    <div className="space-y-6">
      {/* 能力切换 */}
      <div className="flex flex-wrap gap-2">
        {AI_CAPABILITIES.map((key) => (
          <button
            key={key}
            onClick={() => switchCapability(key)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
              capability === key
                ? "border-accent bg-accent-soft text-ink"
                : "border-line bg-surface text-muted hover:text-ink"
            }`}
          >
            {AI_CAPABILITY_META[key].label}
          </button>
        ))}
      </div>

      {!configured && (
        <Card>
          <CardBody className="flex items-start gap-3">
            <Settings2 className="mt-0.5 h-5 w-5 text-muted" />
            <div>
              <p className="text-sm font-medium text-ink">AI 助手暂未配置</p>
              <p className="mt-0.5 text-xs text-muted">
                需在服务端环境变量配置 AI Provider 后启用；当前目标、技能、任务、攻略等核心功能不受影响。
              </p>
            </div>
          </CardBody>
        </Card>
      )}

      {/* 输入区 */}
      <Card>
        <CardHeader title={meta.label} subtitle={meta.description} />
        <CardBody className="space-y-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={meta.placeholder}
            rows={4}
            disabled={!configured}
            className="w-full rounded-md border border-line bg-background px-3 py-2 text-sm text-ink outline-none focus:border-accent disabled:opacity-60"
          />
          <div className="flex items-center gap-2">
            <Button
              onClick={() => run(capability, input)}
              disabled={!configured || pending}
            >
              <Send className="h-4 w-4" />
              {pending ? "生成中…" : "生成草稿"}
            </Button>
            {error && (
              <Button variant="outline" disabled={pending} onClick={() => run(capability, input)}>
                <RefreshCw className="h-4 w-4" /> 重试
              </Button>
            )}
          </div>
        </CardBody>
      </Card>

      {/* 错误提示：保留输入，可重试 */}
      {error && (
        <Card className="border-accent/40">
          <CardBody className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 text-accent" />
            <div>
              <p className="text-sm font-medium text-ink">生成未成功</p>
              <p className="mt-0.5 text-xs text-muted">{error}</p>
            </div>
          </CardBody>
        </Card>
      )}

      {/* 结果区：AI 输出均为草稿，确认后才落库 */}
      {result?.kind === "persona" && (
        <Card>
          <CardHeader title="画像解读" subtitle="AI 草稿，仅供参考" />
          <CardBody className="space-y-3">
            <p className="text-sm leading-relaxed text-ink-soft">{result.summary}</p>
            {result.highlights.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {result.highlights.map((h, i) => (
                  <Badge key={i} tone="bluegray">
                    {h}
                  </Badge>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {result?.kind === "goals" && (
        <div className="space-y-4">
          {result.goals.map((goal, i) => (
            <Card key={`goal-${i}`}>
              <CardBody className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-ink">{goal.title}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge tone="accent">{TIER_LABEL[goal.tier]}</Badge>
                      <Badge tone="muted">优先级 {goal.priority}</Badge>
                    </div>
                  </div>
                  {adopted.has(`goal:${i}`) ? adoptedButton(`goal:${i}`) : (
                    <Button size="sm" variant="outline" disabled={adoptingKey === `goal:${i}`} onClick={() => adoptGoal(goal, i)}>
                      采纳为目标
                    </Button>
                  )}
                </div>
                {goal.description && <p className="text-xs text-muted">{goal.description}</p>}
                {goal.successCriteria && (
                  <p className="text-xs text-ink-soft">验收标准：{goal.successCriteria}</p>
                )}
              </CardBody>
            </Card>
          ))}
          {result.quests.map((quest, i) => (
            <Card key={`quest-${i}`}>
              <CardBody className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-ink">{quest.title}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge tone="bluegray">{TYPE_LABEL[quest.type]}</Badge>
                      <Badge tone="muted">{DIFFICULTY_LABEL[quest.difficulty]}</Badge>
                      <Badge tone="muted">+{quest.xpReward} XP</Badge>
                    </div>
                  </div>
                  {adopted.has(`quest:${i}`) ? adoptedButton(`quest:${i}`) : (
                    <Button size="sm" variant="outline" disabled={adoptingKey === `quest:${i}`} onClick={() => adoptQuest(quest, i)}>
                      采纳为任务
                    </Button>
                  )}
                </div>
                {quest.description && <p className="text-xs text-muted">{quest.description}</p>}
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {result?.kind === "skills" && (
        <div className="space-y-4">
          {result.items.map((skill, i) => (
            <Card key={`skill-${i}`}>
              <CardBody className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-ink">{skill.name}</p>
                  {skill.category && <Badge tone="bluegray">{skill.category}</Badge>}
                  {skill.description && <p className="text-xs text-muted">{skill.description}</p>}
                </div>
                {adopted.has(`skill:${i}`) ? adoptedButton(`skill:${i}`) : (
                  <Button size="sm" variant="outline" disabled={adoptingKey === `skill:${i}`} onClick={() => adoptSkill(skill, i)}>
                    采纳为技能
                  </Button>
                )}
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {result?.kind === "guide" && (
        <Card>
          <CardHeader title="攻略草稿" subtitle="确认后保存为草稿攻略" />
          <CardBody className="space-y-3">
            <div>
              <p className="text-sm font-medium text-ink">{result.draft.title}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <Badge tone="accent">{GUIDE_CATEGORY_LABEL[result.draft.category]}</Badge>
              </div>
            </div>
            {result.draft.scenario && <p className="text-xs text-muted">适用场景：{result.draft.scenario}</p>}
            {result.draft.summary && <p className="text-sm text-ink-soft">{result.draft.summary}</p>}
            {result.draft.steps.length > 0 && (
              <ol className="space-y-1.5">
                {result.draft.steps.map((step, i) => (
                  <li key={i} className="text-xs text-ink-soft">
                    {i + 1}. {step}
                  </li>
                ))}
              </ol>
            )}
            <div className="pt-1">
              {adopted.has("guide:0") ? adoptedButton("guide:0") : (
                <Button size="sm" variant="outline" disabled={adoptingKey === "guide:0"} onClick={() => adoptGuide(result.draft)}>
                  采纳为攻略草稿
                </Button>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {!result && !error && configured && (
        <Card>
          <CardBody className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <Bot className="h-6 w-6 text-muted" />
            <p className="text-sm font-medium text-ink">选择能力并生成草稿</p>
            <p className="max-w-xs text-xs text-muted">
              AI 给出的目标、技能、任务与攻略均为建议草稿，需你确认后才会写入系统。
            </p>
          </CardBody>
        </Card>
      )}

      {!result && !error && !configured && (
        <Card>
          <CardBody className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <Lightbulb className="h-6 w-6 text-muted" />
            <p className="text-sm font-medium text-ink">暂无 AI 建议</p>
            <p className="max-w-xs text-xs text-muted">配置 AI Provider 后，可在此获得画像解读、目标拆解、技能建议与攻略整理。</p>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
