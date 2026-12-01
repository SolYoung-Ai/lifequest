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
  hash: string;
  icon: LucideIcon;
}

/** 应用内主导航（与路由清单一一对应）。 */
export const NAV_ITEMS: NavItem[] = [
  { label: "控制台", hash: "#/", icon: LayoutDashboard },
  { label: "个人档案", hash: "#/profile", icon: User },
  { label: "人生规划", hash: "#/plan", icon: Target },
  { label: "技能树", hash: "#/skills", icon: GitBranch },
  { label: "任务", hash: "#/quests", icon: ListChecks },
  { label: "成就", hash: "#/achievements", icon: Trophy },
  { label: "人生攻略", hash: "#/guides", icon: BookOpen },
  { label: "人生存档", hash: "#/archive", icon: Archive },
  { label: "人生洞察", hash: "#/insights", icon: Lightbulb },
  { label: "AI 助手", hash: "#/ai", icon: Bot },
  { label: "系统设置", hash: "#/settings", icon: Settings },
];
