import { Gamepad2 } from "lucide-react";
import { NAV_ITEMS } from "@/lib/navigation";
import { navigate } from "@/lib/router";
import { cn } from "@/lib/utils";

interface SidebarProps {
  activePath: string;
  onNavigate?: () => void;
}

export function Sidebar({ activePath, onNavigate }: SidebarProps) {
  return (
    <nav className="flex flex-col gap-1 p-3">
      <button
        type="button"
        onClick={() => {
          navigate("#/");
          onNavigate?.();
        }}
        className="mb-3 flex items-center gap-2.5 rounded-button px-3 py-2 text-left"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-button bg-primary/15 text-primary">
          <Gamepad2 className="h-5 w-5" />
        </span>
        <span className="min-w-0">
          <span className="block text-base font-bold tracking-tight text-text">LifeX</span>
          <span className="block text-[11px] text-muted">人生操作系统</span>
        </span>
      </button>

      {NAV_ITEMS.map((item) => {
        const active = activePath === item.hash.replace("#", "");
        return (
          <button
            key={item.hash}
            onClick={() => {
              navigate(item.hash);
              onNavigate?.();
            }}
            className={cn(
              "flex items-center gap-3 rounded-button px-3 py-2 text-sm transition-colors",
              active ? "bg-primary/15 text-primary" : "text-muted hover:bg-surface-2 hover:text-text",
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
