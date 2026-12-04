import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { NAV_GROUPS, type NavItem } from "@/lib/navigation";
import { navigate } from "@/lib/router";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme";

interface SidebarProps {
  activePath: string;
  collapsed: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
}

function NavButton({
  item,
  active,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <button
      type="button"
      title={collapsed ? item.label : undefined}
      onClick={() => {
        navigate(item.hash);
        onNavigate?.();
      }}
      className={cn(
        "flex items-center gap-3 rounded-button px-3 py-2 text-sm transition-colors ease-cozy",
        collapsed && "justify-center px-2",
        active ? "bg-surface-2 text-text" : "text-muted hover:bg-surface-2 hover:text-text",
      )}
    >
      <item.icon className="h-4 w-4 shrink-0" />
      {!collapsed && (
        <>
          <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>
          {item.soon && <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[10px] text-muted">Soon</span>}
        </>
      )}
    </button>
  );
}

export function Sidebar({ activePath, collapsed, onToggle, onNavigate }: SidebarProps) {
  const { theme } = useTheme();
  return (
    <nav className="flex h-full flex-col gap-1 overflow-y-auto p-3">
      <button
        type="button"
        onClick={() => {
          navigate("#/");
          onNavigate?.();
        }}
        className={cn("mb-3 flex items-center gap-2.5 rounded-button px-2 py-1.5", collapsed && "justify-center px-0")}
      >
        <img
          src={theme === "dark" ? "/mark-inverse.svg" : "/mark.svg"}
          alt="LifeX"
          className="h-9 w-9 shrink-0 rounded-button"
        />
        {!collapsed && (
          <span className="min-w-0">
            <span className="block text-base font-bold tracking-tight text-text">LifeX</span>
            <span className="block text-[11px] text-muted">Life Simulation</span>
          </span>
        )}
      </button>

      {NAV_GROUPS.map((group) => (
        <div key={group.en} className="mt-2 first:mt-0">
          {!collapsed && (
            <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted/70">
              {group.en}
            </p>
          )}
          <div className="space-y-1">
            {group.items.map((item) => (
              <NavButton
                key={item.hash}
                item={item}
                active={item.hash === `#${activePath}`}
                collapsed={collapsed}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={onToggle}
        className="mt-auto hidden items-center gap-2 rounded-button px-3 py-2 text-xs text-muted hover:bg-surface-2 hover:text-text lg:flex"
      >
        {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
        {!collapsed && "收起导航"}
      </button>
    </nav>
  );
}
