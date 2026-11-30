import { redirect } from "next/navigation";
import { loadHomeData } from "@/server/home/load";
import { ProfileCard } from "@/components/features/home/profile-card";
import { QuickRecord } from "@/components/features/home/quick-record";
import { MainGoals } from "@/components/features/home/main-goals";
import { QuestList } from "@/components/features/home/quest-list";
import { SkillGrowth } from "@/components/features/home/skill-growth";
import { RecentAchievements } from "@/components/features/home/recent-achievements";
import { Timeline } from "@/components/features/home/timeline";

export default async function HomeConsolePage() {
  const data = await loadHomeData();
  if (!data) redirect("/login");

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ProfileCard profile={data.profile} />
        </div>
        <QuickRecord />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <MainGoals goals={data.mainGoals} />
        <QuestList quests={data.quests} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SkillGrowth skills={data.skills} />
        <RecentAchievements achievements={data.achievements} />
      </div>

      <Timeline events={data.events} />
    </div>
  );
}
