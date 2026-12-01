import { useCallback, useEffect, useState } from "react";
import { useHashRoute, navigate } from "@/lib/router";
import { AppShell, titleForRoute } from "@/components/layout/app-shell";
import { HomeBoard } from "@/modules/home/home-board";
import { ProfileBoard } from "@/modules/profile/profile-board";
import { PlanBoard } from "@/modules/plan/plan-board";
import { SkillsBoard } from "@/modules/skills/skills-board";
import { QuestBoard } from "@/modules/quests/quest-board";
import { AchievementsBoard } from "@/modules/achievements/achievements-board";
import { GuidesBoard } from "@/modules/guides/guides-board";
import { ArchiveBoard } from "@/modules/archive/archive-board";
import { InsightsBoard } from "@/modules/insights/insights-board";
import { AiBoard } from "@/modules/ai/ai-board";
import { SettingsBoard } from "@/modules/settings/settings-board";
import { OnboardingFlow } from "@/modules/onboarding/onboarding-flow";
import { ModulePlaceholder } from "@/modules/placeholder";
import { getOnboardingProgress } from "@/storage/services";

export default function App() {
  const route = useHashRoute();
  const [gate, setGate] = useState<"loading" | "open" | "done">("loading");

  useEffect(() => {
    let cancelled = false;
    void getOnboardingProgress().then((p) => {
      if (cancelled) return;
      setGate(p.completed ? "done" : "open");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleOnCompleted = useCallback(() => {
    setGate("done");
    navigate("#/");
  }, []);

  if (gate === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        <p className="text-sm text-muted">正在加载…</p>
      </div>
    );
  }

  // 未完成引导：首访进入初始化流程（含直接访问 #/onboarding）。
  if (gate === "open" || route === "/onboarding") {
    return <OnboardingFlow onCompleted={handleOnCompleted} />;
  }

  let page: React.ReactNode;
  switch (route) {
    case "/":
      page = <HomeBoard />;
      break;
    case "/profile":
      page = <ProfileBoard />;
      break;
    case "/plan":
      page = <PlanBoard />;
      break;
    case "/skills":
      page = <SkillsBoard />;
      break;
    case "/quests":
      page = <QuestBoard />;
      break;
    case "/achievements":
      page = <AchievementsBoard />;
      break;
    case "/guides":
      page = <GuidesBoard />;
      break;
    case "/archive":
      page = <ArchiveBoard />;
      break;
    case "/insights":
      page = <InsightsBoard />;
      break;
    case "/ai":
      page = <AiBoard />;
      break;
    case "/settings":
      page = <SettingsBoard />;
      break;
    default:
      page = <ModulePlaceholder title={titleForRoute(route)} />;
  }

  return (
    <AppShell title={titleForRoute(route)}>
      {page}
    </AppShell>
  );
}
