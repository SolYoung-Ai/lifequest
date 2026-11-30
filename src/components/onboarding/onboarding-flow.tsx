"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, LogOut, RotateCcw } from "lucide-react";
import { AuthShell } from "@/components/layout/auth-shell";
import { Button, Dialog, Progress } from "@/components/ui";
import { QuestionCard } from "./question-card";
import { PreviewSummary } from "./preview-summary";
import { buildQuestionSequence, QUESTION_MAP } from "@/lib/onboarding";
import {
  confirmOnboardingAction,
  resetOnboardingAction,
} from "@/server/onboarding/commit-actions";
import {
  generatePreviewAction,
} from "@/server/onboarding/preview-actions";
import {
  getOnboardingProgressAction,
  saveAnswerAction,
  skipAnswerAction,
} from "@/server/onboarding/progress-actions";
import type {
  AnswerMap,
  AnswerValue,
  DimensionKey,
  OnboardingDraft,
} from "@/lib/onboarding/types";

const DIMENSION_LABEL: Record<DimensionKey, string> = {
  stage: "人生阶段",
  identity: "基础身份",
  career: "职业与状态",
  trait: "行为偏好",
  skill: "能力与技能",
  interest: "兴趣方向",
  value: "人生价值观",
  life_state: "生活状态",
  future: "未来目标",
  resource: "时间资源",
  growth: "成长方式",
};

export function OnboardingFlow() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<"questions" | "preview">("questions");
  const [draft, setDraft] = useState<OnboardingDraft | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [exitOpen, setExitOpen] = useState(false);
  const [resetting, startResetTransition] = useTransition();

  const sequence = useMemo(() => buildQuestionSequence(answers), [answers]);

  // 恢复上次进度
  useEffect(() => {
    let cancelled = false;
    startTransition(async () => {
      const progress = await getOnboardingProgressAction();
      if (cancelled) return;
      if (progress.completed) {
        router.replace("/app");
        return;
      }
      setAnswers(progress.answers);
      setStep(Math.min(progress.step ?? 0, Math.max(0, sequence.length - 1)));
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentQuestion = QUESTION_MAP[sequence[step]];
  // 进度按当前题号位置计算，与顶部「第 n / 总数 题」口径一致；末题满格。
  const percent = sequence.length
    ? Math.round(((step + 1) / sequence.length) * 100)
    : 0;

  const persist = useCallback((key: string, value: AnswerValue) => {
    // 即时落库；保存失败不打断填写，仅在底部提示
    void saveAnswerAction(key, value).then((res) => {
      if (!res.ok) setError(res.error ?? "答案保存失败，请稍后重试。");
    });
  }, []);

  const handleSingle = (value: string) => {
    if (!currentQuestion) return;
    setAnswers((prev) => ({ ...prev, [currentQuestion.key]: value }));
    persist(currentQuestion.key, value);
  };

  const handleMulti = (values: string[]) => {
    if (!currentQuestion) return;
    setAnswers((prev) => ({ ...prev, [currentQuestion.key]: values }));
    persist(currentQuestion.key, values);
  };

  const handleText = (text: string) => {
    if (!currentQuestion) return;
    setAnswers((prev) => ({ ...prev, [currentQuestion.key]: { text } }));
  };

  const canProceed = () => {
    if (!currentQuestion) return false;
    const value = answers[currentQuestion.key];
    if (currentQuestion.type === "text") return true;
    if (currentQuestion.type === "multi") return Array.isArray(value) && value.length > 0;
    return typeof value === "string" && value.length > 0;
  };

  const handleSkip = () => {
    if (!currentQuestion) return;
    skipAnswerAction(currentQuestion.key).then((res) => {
      if (!res.ok) setError(res.error ?? "跳过失败，请稍后重试。");
    });
    setAnswers((prev) => ({ ...prev, [currentQuestion.key]: { skipped: true } }));
    advance();
  };

  function advance() {
    if (!currentQuestion) return;
    // 文本题在离开前落库
    if (currentQuestion.type === "text") {
      const raw = answers[currentQuestion.key];
      const text = raw && typeof raw === "object" && !Array.isArray(raw) ? raw.text ?? "" : "";
      if (text.trim()) {
        persist(currentQuestion.key, { text: text.trim() });
      } else {
        skipAnswerAction(currentQuestion.key).then((res) => {
          if (!res.ok) setError(res.error ?? "保存失败，请稍后重试。");
        });
      }
    }

    if (step === sequence.length - 1) {
      startTransition(async () => {
        const res = await generatePreviewAction();
        if (res.ok) {
          setDraft(res.draft);
          setPhase("preview");
          setError(null);
        } else {
          setError(res.error ?? "生成预览失败，请重试。");
        }
      });
    } else {
      setStep((s) => s + 1);
    }
  }

  const handleNext = () => {
    if (!canProceed()) return;
    setError(null);
    advance();
  };

  const handlePrev = () => {
    setError(null);
    setStep((s) => Math.max(0, s - 1));
  };

  const handleConfirm = () => {
    if (!draft) return;
    startTransition(async () => {
      const res = await confirmOnboardingAction(draft);
      if (res.ok) {
        router.replace("/app");
      } else {
        setError(res.error ?? "确认失败，请稍后重试。");
      }
    });
  };

  const handleReset = () => {
    startResetTransition(async () => {
      const res = await resetOnboardingAction();
      if (res.ok) {
        setAnswers({});
        setStep(0);
        setPhase("questions");
        setDraft(null);
        setExitOpen(false);
        setError(null);
      } else {
        setError(res.error ?? "重置失败，请稍后重试。");
      }
    });
  };

  if (!loaded) {
    return (
      <AuthShell title="人生初始化" subtitle="正在恢复你的进度…" footer="答案会自动保存在你的账户下。">
        <div className="h-24" />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={phase === "questions" ? "人生初始化" : "档案预览"}
      subtitle={
        phase === "questions"
          ? "几道题，帮助系统初步理解你"
          : "确认前以下内容仅为草稿，可返回修改"
      }
      footer="这些回答将用于生成初始规划，确认后才正式创建，之后可随时调整。"
    >
      <div className="space-y-6">
        {phase === "questions" && currentQuestion && (
          <>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="rounded-sm border-2 border-ink bg-surface px-2 py-0.5 text-xs font-semibold text-ink-soft">
                  {DIMENSION_LABEL[currentQuestion.dimension]}
                </span>
                <span className="pixel-hud text-xs text-muted">
                  {step + 1} / {sequence.length}
                </span>
              </div>
              <Progress value={percent} tone="accent" />
            </div>

            <div key={currentQuestion.key} className="animate-question-in">
              <QuestionCard
                question={currentQuestion}
                value={answers[currentQuestion.key]}
                disabled={pending}
                onSingle={handleSingle}
                onMulti={handleMulti}
                onText={handleText}
              />
            </div>

            {error && <p className="text-xs text-accent" role="alert">{error}</p>}

            <div className="flex items-center justify-between">
              <Button
                variant="ghost"
                size="sm"
                onClick={handlePrev}
                disabled={step === 0 || pending}
              >
                <ArrowLeft className="h-4 w-4" /> 上一题
              </Button>

              <div className="flex items-center gap-2">
                {currentQuestion.skippable && (
                  <Button variant="ghost" size="sm" onClick={handleSkip} disabled={pending}>
                    跳过
                  </Button>
                )}
                <Button variant="primary" size="sm" onClick={handleNext} disabled={!canProceed() || pending} loading={pending}>
                  {step === sequence.length - 1 ? "生成预览" : "下一题"} <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-line pt-4">
              <button
                type="button"
                onClick={() => setExitOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-ink"
              >
                <LogOut className="h-3.5 w-3.5" /> 退出并保存
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={resetting}
                className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" /> 重新初始化
              </button>
            </div>
          </>
        )}

        {phase === "preview" && draft && (
          <>
            <PreviewSummary draft={draft} />
            {error && <p className="text-xs text-accent" role="alert">{error}</p>}
            <div className="flex items-center justify-between">
              <Button variant="outline" size="sm" onClick={() => setPhase("questions")} disabled={pending}>
                <ArrowLeft className="h-4 w-4" /> 返回修改
              </Button>
              <Button variant="accent" size="sm" onClick={handleConfirm} disabled={pending} loading={pending}>
                确认并创建我的档案
              </Button>
            </div>
          </>
        )}
      </div>

      <Dialog
        open={exitOpen}
        onClose={() => setExitOpen(false)}
        title="退出并保存"
        description="本次填写的答案已自动保存，下次进入可从当前位置继续。"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setExitOpen(false)}>
              继续填写
            </Button>
            <Button variant="primary" size="sm" onClick={() => setExitOpen(false)}>
              已保存，先离开
            </Button>
          </>
        }
      >
        <p className="text-xs text-ink-soft">
          未生成的草稿不会写入你的正式档案；已填答案归属当前账户，可随时回来修改。
        </p>
      </Dialog>
    </AuthShell>
  );
}
