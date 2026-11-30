import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Question } from "@/lib/onboarding/types";

interface QuestionCardProps {
  question: Question;
  value: unknown;
  disabled?: boolean;
  onSingle: (value: string) => void;
  onMulti: (values: string[]) => void;
  onText: (text: string) => void;
}

export function QuestionCard({
  question,
  value,
  disabled,
  onSingle,
  onMulti,
  onText,
}: QuestionCardProps) {
  const selectedSingle = typeof value === "string" ? value : null;
  const selectedMulti = Array.isArray(value) ? value : [];
  const textValue =
    value && typeof value === "object" && !Array.isArray(value)
      ? ((value as { text?: string }).text ?? "")
      : "";

  const optionBase =
    "w-full rounded-sm border-2 px-4 py-3 text-left text-sm transition-all";
  const optionIdle = "border-ink bg-surface text-ink-soft hover:border-accent";
  const optionActive = "border-ink bg-accent-soft text-ink shadow-sm";

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold tracking-tight text-ink">{question.prompt}</h2>
        {question.hint && <p className="mt-1 text-xs text-muted">{question.hint}</p>}
      </div>

      {question.type === "single" && question.options && (
        <div className="space-y-2.5">
          {question.options.map((option, i) => (
            <button
              key={option.value}
              type="button"
              disabled={disabled}
              onClick={() => onSingle(option.value)}
              className={cn(
                optionBase,
                "flex items-center gap-3",
                selectedSingle === option.value ? optionActive : optionIdle,
              )}
            >
              <span
                className={cn(
                  "pixel-hud flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border-2 border-ink text-xs font-bold",
                  selectedSingle === option.value ? "bg-accent text-ink" : "bg-surface text-muted",
                )}
              >
                {String.fromCharCode(65 + i)}
              </span>
              {option.label}
            </button>
          ))}
        </div>
      )}

      {question.type === "multi" && question.options && (
        <div className="space-y-2.5">
          {question.options.map((option, i) => {
            const active = selectedMulti.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                disabled={disabled}
                onClick={() => {
                  const next = active
                    ? selectedMulti.filter((v) => v !== option.value)
                    : [...selectedMulti, option.value];
                  onMulti(next);
                }}
                className={cn(
                  optionBase,
                  "flex items-center gap-3",
                  active ? optionActive : optionIdle,
                )}
              >
                <span
                  className={cn(
                    "pixel-hud flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border-2 border-ink text-xs font-bold",
                    active ? "bg-accent text-ink" : "bg-surface text-muted",
                  )}
                >
                  {String.fromCharCode(65 + i)}
                </span>
                {option.label}
              </button>
            );
          })}
        </div>
      )}

      {question.type === "text" && (
        <Input
          value={textValue}
          disabled={disabled}
          placeholder="写下你的回答（可留空跳过）"
          onChange={(e) => onText(e.target.value)}
        />
      )}
    </div>
  );
}
