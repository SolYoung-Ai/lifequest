import { ProfileCard } from "@/components/features/home/profile-card";
import { QuestList } from "@/components/features/home/quest-list";
import { SkillGrowth } from "@/components/features/home/skill-growth";
import { RecentAchievements } from "@/components/features/home/recent-achievements";
import { Timeline } from "@/components/features/home/timeline";

export default function HomeConsolePage() {
  return (
    <div className="space-y-6">
      <ProfileCard />
      <div className="grid gap-6 lg:grid-cols-2">
        <QuestList />
        <SkillGrowth />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <RecentAchievements />
        <Timeline />
      </div>
    </div>
  );
}
