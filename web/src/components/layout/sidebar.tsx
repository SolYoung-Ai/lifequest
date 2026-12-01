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
