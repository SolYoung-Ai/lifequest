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

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-ink">
          {question.prompt}
        </h2>
        {question.hint && <p className="mt-1 text-xs text-muted">{question.hint}</p>}
      </div>

      {question.type === "single" && question.options && (
        <div className="space-y-2">
          {question.options.map((option) => (
            <button
              key={option.value}
              type="button"
              disabled={disabled}
              onClick={() => onSingle(option.value)}
              className={cn(
                "w-full rounded-md border px-4 py-3 text-left text-sm transition-colors",
                selectedSingle === option.value
                  ? "border-accent bg-accent-soft text-ink"
                  : "border-line bg-surface text-ink-soft hover:border-muted",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      {question.type === "multi" && question.options && (
        <div className="space-y-2">
          {question.options.map((option) => {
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
                  "w-full rounded-md border px-4 py-3 text-left text-sm transition-colors",
                  active
                    ? "border-accent bg-accent-soft text-ink"
                    : "border-line bg-surface text-ink-soft hover:border-muted",
                )}
              >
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
