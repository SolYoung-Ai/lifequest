import {
  LayoutDashboard,
  User,
  Target,
  GitBranch,
  ListChecks,
  Trophy,
  BookOpen,
  Archive,
  Lightbulb,
  Bot,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

/** 应用内主导航（与路由清单一一对应）。 */
export const NAV_ITEMS: NavItem[] = [
  { label: "控制台", href: "/app", icon: LayoutDashboard },
  { label: "个人档案", href: "/app/profile", icon: User },
  { label: "人生规划", href: "/app/plan", icon: Target },
  { label: "技能树", href: "/app/skills", icon: GitBranch },
  { label: "任务", href: "/app/quests", icon: ListChecks },
  { label: "成就", href: "/app/achievements", icon: Trophy },
  { label: "人生攻略", href: "/app/guides", icon: BookOpen },
  { label: "人生存档", href: "/app/archive", icon: Archive },
  { label: "人生洞察", href: "/app/insights", icon: Lightbulb },
  { label: "AI 助手", href: "/app/ai-guide", icon: Bot },
  { label: "系统设置", href: "/app/settings", icon: Settings },
];
