import type { ReactNode } from "react";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <span className="text-sm font-semibold tracking-[0.18em] text-ink">LIFEQUEST</span>
          <h1 className="mt-3 text-xl font-semibold tracking-tight text-ink">{title}</h1>
          <p className="mt-1 text-sm text-muted">{subtitle}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-6 shadow-card">
          {children}
        </div>
        <div className="mt-6 text-center text-xs text-muted">{footer}</div>
      </div>
    </div>
  );
}
