import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  trailing?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, hint, error, trailing, className, id, ...props }, ref) => {
    const inputId = id ?? props.name;
    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className="mb-1.5 block text-xs font-semibold text-ink-soft">
            {label}
          </label>
        )}
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            className={cn(
              "h-10 w-full rounded-sm border-2 border-ink bg-surface px-3 text-sm text-ink placeholder:text-muted",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
              error ? "border-accent" : "border-line",
              trailing ? "pr-10" : undefined,
              className,
            )}
            aria-invalid={Boolean(error)}
            {...props}
          />
          {trailing && <div className="absolute right-3 top-1/2 -translate-y-1/2">{trailing}</div>}
        </div>
        {error ? (
          <p className="mt-1 text-xs text-accent">{error}</p>
        ) : hint ? (
          <p className="mt-1 text-xs text-muted">{hint}</p>
        ) : null}
      </div>
    );
  },
);

Input.displayName = "Input";
