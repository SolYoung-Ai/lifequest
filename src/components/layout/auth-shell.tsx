import type { ReactNode } from "react";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <span className="pixel-hud inline-flex items-center gap-2 rounded-sm border-2 border-ink bg-surface px-3 py-1 text-xs font-bold tracking-[0.18em] text-ink">
            <span className="h-2 w-2 bg-accent" />
            LIFEQUEST
          </span>
          <h1 className="mt-3 text-xl font-bold tracking-tight text-ink">{title}</h1>
          <p className="mt-1 text-sm text-muted">{subtitle}</p>
        </div>
        <div className="pixel-panel p-6">{children}</div>
        <div className="mt-6 text-center text-xs text-muted">{footer}</div>
      </div>
    </div>
  );
}
