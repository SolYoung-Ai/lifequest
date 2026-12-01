import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useHashRoute, navigate } from "@/lib/router";
import { AppShell, titleForRoute } from "@/components/layout/app-shell";
import { ModulePlaceholder } from "@/modules/placeholder";
import { getOnboardingProgress } from "@/storage/services";

const HomeBoard = lazy(() => import("@/modules/home/home-board").then((m) => ({ default: m.HomeBoard })));
const ProfileBoard = lazy(() => import("@/modules/profile/profile-board").then((m) => ({ default: m.ProfileBoard })));
const PlanBoard = lazy(() => import("@/modules/plan/plan-board").then((m) => ({ default: m.PlanBoard })));
const SkillsBoard = lazy(() => import("@/modules/skills/skills-board").then((m) => ({ default: m.SkillsBoard })));
const QuestBoard = lazy(() => import("@/modules/quests/quest-board").then((m) => ({ default: m.QuestBoard })));
const AchievementsBoard = lazy(() => import("@/modules/achievements/achievements-board").then((m) => ({ default: m.AchievementsBoard })));
const GuidesBoard = lazy(() => import("@/modules/guides/guides-board").then((m) => ({ default: m.GuidesBoard })));
const ArchiveBoard = lazy(() => import("@/modules/archive/archive-board").then((m) => ({ default: m.ArchiveBoard })));
const InsightsBoard = lazy(() => import("@/modules/insights/insights-board").then((m) => ({ default: m.InsightsBoard })));
const AiBoard = lazy(() => import("@/modules/ai/ai-board").then((m) => ({ default: m.AiBoard })));
const SettingsBoard = lazy(() => import("@/modules/settings/settings-board").then((m) => ({ default: m.SettingsBoard })));
const OnboardingFlow = lazy(() =>
  import("@/modules/onboarding/onboarding-flow").then((m) => ({ default: m.OnboardingFlow })),
);

function PageFallback() {
  return (
    <div className="flex min-h-[240px] items-center justify-center">
      <p className="text-sm text-muted">加载中…</p>
    </div>
  );
}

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

  if (gate === "open" || route === "/onboarding") {
    return (
      <Suspense fallback={<PageFallback />}>
        <OnboardingFlow onCompleted={handleOnCompleted} />
      </Suspense>
    );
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
      <Suspense fallback={<PageFallback />}>{page}</Suspense>
    </AppShell>
  );
}
