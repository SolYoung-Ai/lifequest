import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw, SkipForward } from "lucide-react";
import { Button, Progress } from "@/components/ui";
import { QuestionCard } from "./question-card";
import { PreviewSummary } from "./preview-summary";
import {
  buildQuestionSequence,
  QUESTION_MAP,
  type AnswerMap,
  type DimensionKey,
  type OnboardingDraft,
} from "@/lib/onboarding";
import {
  confirmOnboarding,
  generateOnboardingDraft,
  getOnboardingProgress,
  resetOnboarding,
  saveOnboardingProgress,
  skipOnboarding,
} from "@/storage/services";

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

interface OnboardingFlowProps {
  onCompleted: () => void;
}

export function OnboardingFlow({ onCompleted }: OnboardingFlowProps) {
  const [loaded, setLoaded] = useState(false);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<"questions" | "preview">("questions");
  const [draft, setDraft] = useState<OnboardingDraft | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sequence = useMemo(() => buildQuestionSequence(answers), [answers]);

  // 恢复上次进度
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const progress = await getOnboardingProgress();
      if (cancelled) return;
      if (progress.completed) {
        onCompleted();
        return;
      }
      setAnswers(progress.answers);
      setStep(Math.min(progress.step, Math.max(0, buildQuestionSequence(progress.answers).length - 1)));
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 进度即时落库（恢复完成后才写，避免覆盖空快照）
  useEffect(() => {
    if (!loaded) return;
    void saveOnboardingProgress(answers, step, draft);
  }, [loaded, answers, step, draft]);

  const safeStep = Math.min(step, Math.max(0, sequence.length - 1));
  const currentQuestion = QUESTION_MAP[sequence[safeStep]];
  const percent = sequence.length ? Math.round(((safeStep + 1) / sequence.length) * 100) : 0;

  const handleSingle = useCallback(
    (value: string) => {
      if (!currentQuestion) return;
      setAnswers((prev) => ({ ...prev, [currentQuestion.key]: value }));
    },
    [currentQuestion],
  );

  const handleMulti = useCallback(
    (values: string[]) => {
      if (!currentQuestion) return;
      setAnswers((prev) => ({ ...prev, [currentQuestion.key]: values }));
    },
    [currentQuestion],
  );

  const handleText = useCallback(
    (text: string) => {
      if (!currentQuestion) return;
      setAnswers((prev) => ({ ...prev, [currentQuestion.key]: { text } }));
    },
    [currentQuestion],
  );

  const canProceed = () => {
    if (!currentQuestion) return false;
    const value = answers[currentQuestion.key];
    if (currentQuestion.type === "text") return true;
    if (currentQuestion.type === "multi") return Array.isArray(value) && value.length > 0;
    return typeof value === "string" && value.length > 0;
  };

  function advance() {
    if (!currentQuestion) return;
    if (step === sequence.length - 1) {
      setPending(true);
      setError(null);
      try {
        const nextDraft = generateOnboardingDraft(answers);
        setDraft(nextDraft);
        setPhase("preview");
      } catch (err) {
        setError(err instanceof Error ? err.message : "生成预览失败，请重试。");
      } finally {
        setPending(false);
      }
    } else {
      setStep((s) => s + 1);
    }
  }

  const handleNext = () => {
    if (!canProceed()) return;
    setError(null);
    advance();
  };

  const handleSkip = () => {
    if (!currentQuestion) return;
    setAnswers((prev) => ({ ...prev, [currentQuestion.key]: { skipped: true } }));
    if (step === sequence.length - 1) {
      const nextDraft = generateOnboardingDraft(answers);
      setDraft(nextDraft);
      setPhase("preview");
    } else {
      setStep((s) => s + 1);
    }
  };

  const handlePrev = () => {
    setError(null);
    setStep((s) => Math.max(0, s - 1));
  };

  const handleConfirm = () => {
    if (!draft) return;
    setPending(true);
    setError(null);
    void (async () => {
      const res = await confirmOnboarding(draft, answers);
      setPending(false);
      if (res.ok) {
        onCompleted();
      } else {
        setError(res.error ?? "确认失败，请稍后重试。");
      }
    })();
  };

  const handleReset = () => {
    void (async () => {
      await resetOnboarding();
      setAnswers({});
      setStep(0);
      setPhase("questions");
      setDraft(null);
      setError(null);
    })();
  };

  const handleSkipAll = () => {
    if (pending) return;
    setPending(true);
    setError(null);
    void (async () => {
      const res = await skipOnboarding();
      setPending(false);
      if (res.ok) {
        onCompleted();
      } else {
        setError(res.error ?? "跳过失败，请稍后重试。");
      }
    })();
  };

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        <p className="text-sm text-muted">正在恢复你的进度…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg">
      <div className="mx-auto w-full max-w-2xl px-4 py-10">
        <header className="mb-6 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl font-bold tracking-tight text-text">
              {phase === "questions" ? "人生初始化" : "档案预览"}
            </h1>
            <p className="text-xs text-muted">
              {phase === "questions"
                ? "几道题，帮助系统初步理解你（也可以跳过，先逛逛）"
                : "确认前以下内容仅为草稿，可返回修改"}
            </p>
          </div>
          {phase === "questions" && (
            <button
              type="button"
              onClick={handleSkipAll}
              disabled={pending}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-button px-2 py-1 text-xs text-muted transition-colors hover:text-text disabled:opacity-60"
            >
              <SkipForward className="h-3.5 w-3.5" /> 跳过引导，先逛逛
            </button>
          )}
        </header>

        <div className="space-y-6">
          {phase === "questions" && currentQuestion && (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="rounded-button border border-line bg-surface px-2 py-0.5 text-xs font-semibold text-muted">
                    {DIMENSION_LABEL[currentQuestion.dimension]}
                  </span>
                  <span className="num text-xs text-muted">
                    {step + 1} / {sequence.length}
                  </span>
                </div>
                <Progress value={percent} tone="primary" />
              </div>

              <QuestionCard
                question={currentQuestion}
                value={answers[currentQuestion.key]}
                disabled={pending}
                onSingle={handleSingle}
                onMulti={handleMulti}
                onText={handleText}
              />

              {error && <p className="text-xs text-down" role="alert">{error}</p>}

              <div className="flex items-center justify-between">
                <Button variant="ghost" size="sm" onClick={handlePrev} disabled={step === 0 || pending}>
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
                <span className="text-xs text-muted">答案会自动保存在本机浏览器。</span>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={pending}
                  className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-text"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> 重新初始化
                </button>
              </div>
            </>
          )}

          {phase === "preview" && draft && (
            <>
              <PreviewSummary draft={draft} />
              {error && <p className="text-xs text-down" role="alert">{error}</p>}
              <div className="flex items-center justify-between">
                <Button variant="outline" size="sm" onClick={() => setPhase("questions")} disabled={pending}>
                  <ArrowLeft className="h-4 w-4" /> 返回修改
                </Button>
                <Button variant="primary" size="sm" onClick={handleConfirm} disabled={pending} loading={pending}>
                  确认并创建我的档案
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
