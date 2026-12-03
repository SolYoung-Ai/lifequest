import { Badge, Card, CardBody } from "@/components/ui";
import { BEHAVIOR_LABELS } from "@/lib/onboarding/scoring";
import type { BehaviorKey, OnboardingDraft } from "@/lib/onboarding/types";

interface PreviewSummaryProps {
  draft: OnboardingDraft;
}

const BEHAVIOR_KEYS: BehaviorKey[] = [
  "autonomy",
  "planning",
  "exploration",
  "decision",
  "learning",
  "drive",
];

function ScoreBar({ label, score }: { label: string; score: number }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted">{label}</span>
        <span className="num text-muted">{score}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
        <div className="h-full bg-primary" style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}

export function PreviewSummary({ draft }: PreviewSummaryProps) {
  const { profile, behavior, skillSuggestions, directionSuggestions, goalSuggestions } = draft;
  const initial = profile.displayName.trim().charAt(0).toUpperCase() || "冒";

  return (
    <div className="space-y-5">
      {/* 角色档案面板 */}
      <Card>
        <CardBody className="space-y-3">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-card bg-primary text-lg font-bold text-on-primary">
              {initial}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold text-text">{profile.displayName}</h3>
                {profile.personaTitle && <Badge tone="primary">{profile.personaTitle}</Badge>}
              </div>
              <p className="mt-1 text-xs text-muted">
                {[profile.location, profile.occupation].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
          {profile.bio && <p className="text-sm text-muted">{profile.bio}</p>}
          {profile.lifeVision && (
            <p className="rounded-button border border-line bg-surface-2 px-3 py-2 text-xs text-muted">
              <span className="font-semibold text-text">人生愿景：</span>
              {profile.lifeVision}
            </p>
          )}
          {profile.values.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {profile.values.map((v) => (
                <Badge key={v} tone="primary">{v}</Badge>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {/* 行为偏好数值板 */}
      <Card>
        <CardBody className="space-y-4">
          <h3 className="text-sm font-bold text-text">行为偏好画像</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {BEHAVIOR_KEYS.map((key) => (
              <ScoreBar key={key} label={BEHAVIOR_LABELS[key]} score={behavior.scores[key]} />
            ))}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted">潜在优势</p>
            <div className="flex flex-wrap gap-1.5">
              {behavior.strengths.map((s) => (
                <Badge key={s} tone="up">{s}</Badge>
              ))}
            </div>
          </div>
          <div className="grid gap-2 text-xs text-muted sm:grid-cols-2">
            <p className="rounded-button border border-line bg-surface-2 px-3 py-2">
              任务偏好：{behavior.taskPreference}
            </p>
            <p className="rounded-button border border-line bg-surface-2 px-3 py-2">
              学习偏好：{behavior.learningPreference}
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-muted">待探索方向</p>
            <ul className="space-y-1">
              {behavior.exploration.map((e) => (
                <li key={e} className="flex items-start gap-1.5 text-xs text-muted">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-primary" />
                  {e}
                </li>
              ))}
            </ul>
          </div>
        </CardBody>
      </Card>

      {skillSuggestions.length > 0 && (
        <Card>
          <CardBody className="space-y-3">
            <h3 className="text-sm font-bold text-text">初始技能建议</h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {skillSuggestions.map((skill) => (
                <div key={skill.name} className="rounded-button border border-line bg-surface-2 px-3 py-2.5">
                  <p className="text-sm font-semibold text-text">{skill.name}</p>
                  <p className="mt-0.5 text-xs text-muted">{skill.category}</p>
                  <p className="mt-1 text-xs text-muted">{skill.description}</p>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {directionSuggestions.length > 0 && (
        <Card>
          <CardBody className="space-y-2">
            <h3 className="text-sm font-bold text-text">方向建议</h3>
            <ul className="space-y-1.5">
              {directionSuggestions.map((d) => (
                <li key={d} className="flex items-start gap-1.5 text-sm text-muted">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-primary" />
                  {d}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {goalSuggestions.length > 0 && (
        <Card>
          <CardBody className="space-y-3">
            <h3 className="text-sm font-bold text-text">初始目标建议</h3>
            <p className="text-xs text-muted">以下为建议草稿，确认后才会创建；之后可随时调整。</p>
            <div className="space-y-2">
              {goalSuggestions.map((goal) => (
                <div key={goal.title} className="rounded-button border border-line bg-surface-2 px-3 py-2.5">
                  <p className="text-sm font-semibold text-text">{goal.title}</p>
                  <p className="mt-0.5 text-xs text-muted">{goal.description}</p>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
