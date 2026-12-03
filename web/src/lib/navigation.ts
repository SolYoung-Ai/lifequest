import {
  LayoutDashboard,
  ListChecks,
  Target,
  Archive,
  CalendarDays,
  BookOpen,
  Wallet,
  Backpack,
  Store,
  GitBranch,
  Trophy,
  User,
  Map,
  TrendingUp,
  Bot,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  en: string;
  hash: string;
  icon: LucideIcon;
  /** 尚未接入真实业务的占位模块：导航可达，页面为精致空态，不渲染虚假数据。 */
  soon?: boolean;
}

export interface NavGroup {
  label: string;
  en: string;
  items: NavItem[];
}

/** 应用内主导航：WORLD / MANAGEMENT / COLLECTION / SYSTEM 四组。 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "世界",
    en: "WORLD",
    items: [
      { label: "首页", en: "Home", hash: "#/", icon: LayoutDashboard },
      { label: "世界地图", en: "World Map", hash: "#/world", icon: Map },
      { label: "任务", en: "Quests", hash: "#/quests", icon: ListChecks },
      { label: "人生目标", en: "Life Goals", hash: "#/plan", icon: Target },
      { label: "人生旅程", en: "Journey", hash: "#/journey", icon: CalendarDays },
      { label: "存档事件", en: "Archive", hash: "#/archive", icon: Archive },
      { label: "人生攻略", en: "Guides", hash: "#/guides", icon: BookOpen },
    ],
  },
  {
    label: "经营",
    en: "MANAGEMENT",
    items: [
      { label: "钱包", en: "Wallet", hash: "#/wallet", icon: Wallet },
      { label: "背包", en: "Inventory", hash: "#/inventory", icon: Backpack },
      { label: "商店", en: "Shop", hash: "#/shop", icon: Store },
      { label: "技能", en: "Skills", hash: "#/skills", icon: GitBranch },
    ],
  },
  {
    label: "收藏",
    en: "COLLECTION",
    items: [
      { label: "成就", en: "Achievements", hash: "#/achievements", icon: Trophy },
      { label: "玩家档案", en: "Player Profile", hash: "#/profile", icon: User },
      { label: "年度回顾", en: "Review", hash: "#/insights", icon: TrendingUp },
    ],
  },
  {
    label: "系统",
    en: "SYSTEM",
    items: [
      { label: "AI 助手", en: "AI Guide", hash: "#/ai", icon: Bot },
      { label: "设置", en: "Settings", hash: "#/settings", icon: Settings },
    ],
  },
];

/** 扁平导航（供标题匹配、移动端底部导航等使用）。 */
export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export function navItemForHash(hash: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => item.hash === hash);
}
