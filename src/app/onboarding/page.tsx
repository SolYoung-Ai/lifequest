"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { AuthShell } from "@/components/layout/auth-shell";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { completeOnboardingAction } from "@/server/onboarding/actions";

const STEPS = [
  {
    question: "你目前最想优先改善的是哪一面？",
    options: ["事业与创作", "健康与身体", "关系与社交", "学习与技能", "财富与秩序"],
  },
  {
    question: "你更倾向怎样的成长节奏？",
    options: ["稳定持续", "集中突破", "弹性自由", "循序渐进"],
  },
  {
    question: "一年后，你希望自己成为什么样的状态？",
    options: ["作品被更多人看见", "身体更有力量", "思路更清晰", "生活更有条理"],
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const total = STEPS.length;
  const current = STEPS[step];
  const isLast = step === total - 1;

  function next() {
    if (!selected) return;
    const collected = { ...answers, [step]: selected };
    setAnswers(collected);

    if (isLast) {
      const payload = STEPS.map((s, i) => ({
        question_key: `step_${i}`,
        answer_value: { question: s.question, answer: collected[i] },
      }));
      startTransition(async () => {
        const res = await completeOnboardingAction(payload);
        if (res.ok) {
          router.push("/app");
        } else {
          setError(res.error ?? "保存失败，请稍后重试。");
        }
      });
      return;
    }
    setStep((s) => s + 1);
    setSelected(null);
  }

  return (
    <AuthShell title="人生问答" subtitle="几道题，帮助系统初步理解你" footer="这些回答将用于生成你的初始规划，可稍后在档案中调整。">
      <div className="space-y-6">
        <Progress value={((step + 1) / total) * 100} tone="accent" />
        <div>
          <p className="text-xs text-muted">第 {step + 1} / {total} 步</p>
          <h2 className="mt-1 text-base font-semibold text-ink">{current.question}</h2>
        </div>

        <div className="space-y-2">
          {current.options.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setSelected(option)}
              className={cn(
                "w-full rounded-md border px-4 py-3 text-left text-sm transition-colors",
                selected === option
                  ? "border-accent bg-accent-soft text-ink"
                  : "border-line bg-surface text-ink-soft hover:border-muted",
              )}
            >
              {option}
            </button>
          ))}
        </div>

        {error && <p className="text-xs text-accent" role="alert">{error}</p>}

        <div className="flex justify-between">
          <Button variant="ghost" size="sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
            <ArrowLeft className="h-4 w-4" /> 上一步
          </Button>
          <Button variant="primary" size="sm" onClick={next} disabled={!selected || pending} loading={pending}>
            {isLast ? "完成" : "下一步"} <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </AuthShell>
  );
}
