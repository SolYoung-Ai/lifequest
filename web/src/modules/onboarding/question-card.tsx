import { Input } from "@/components/ui";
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
    "w-full rounded-button border px-4 py-3 text-left text-sm transition-colors";
  const optionIdle = "border-line bg-surface-2 text-muted hover:border-primary/50";
  const optionActive = "border-primary bg-primary/15 text-primary";

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold tracking-tight text-text">{question.prompt}</h2>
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
              className={cn(optionBase, "flex items-center gap-3", selectedSingle === option.value ? optionActive : optionIdle)}
            >
              <span
                className={cn(
                  "num flex h-6 w-6 shrink-0 items-center justify-center rounded-button border text-xs font-bold",
                  selectedSingle === option.value
                    ? "border-primary bg-primary text-on-primary"
                    : "border-line bg-surface text-muted",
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
                className={cn(optionBase, "flex items-center gap-3", active ? optionActive : optionIdle)}
              >
                <span
                  className={cn(
                    "num flex h-6 w-6 shrink-0 items-center justify-center rounded-button border text-xs font-bold",
                    active ? "border-primary bg-primary text-on-primary" : "border-line bg-surface text-muted",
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
