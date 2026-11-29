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
        <span className="text-ink-soft">{label}</span>
        <span className="text-muted">{score}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-line/70">
        <div className="h-full rounded-full bg-accent" style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}

export function PreviewSummary({ draft }: PreviewSummaryProps) {
  const { profile, behavior, skillSuggestions, directionSuggestions, goalSuggestions } =
    draft;

  return (
    <div className="space-y-5">
      <Card>
        <CardBody className="space-y-3">
          <h3 className="text-sm font-semibold text-ink">基础档案预览</h3>
          <div className="flex items-baseline gap-3">
            <span className="text-xl font-semibold text-ink">{profile.displayName}</span>
            <Badge tone="brown">{profile.personaTitle}</Badge>
          </div>
          <p className="text-sm text-ink-soft">{profile.bio}</p>
          {(profile.location || profile.occupation) && (
            <p className="text-xs text-muted">
              {[profile.location, profile.occupation].filter(Boolean).join(" · ")}
            </p>
          )}
          {profile.values.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {profile.values.map((v) => (
                <Badge key={v} tone="accent">{v}</Badge>
              ))}
            </div>
          )}
          {profile.lifeVision && (
            <p className="rounded-md bg-background px-3 py-2 text-xs text-ink-soft">
              人生愿景：{profile.lifeVision}
            </p>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-4">
          <h3 className="text-sm font-semibold text-ink">行为偏好画像</h3>
          <p className="text-xs leading-relaxed text-muted">{behavior.summary}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {BEHAVIOR_KEYS.map((key) => (
              <ScoreBar
                key={key}
                label={BEHAVIOR_LABELS[key]}
                score={behavior.scores[key]}
              />
            ))}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-ink-soft">潜在优势</p>
            <div className="flex flex-wrap gap-1.5">
              {behavior.strengths.map((s) => (
                <Badge key={s} tone="sage">{s}</Badge>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-ink-soft">待探索方向</p>
            <ul className="list-inside list-disc text-xs text-ink-soft">
              {behavior.exploration.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
          <div className="grid gap-2 text-xs text-ink-soft sm:grid-cols-2">
            <p>任务偏好：{behavior.taskPreference}</p>
            <p>学习偏好：{behavior.learningPreference}</p>
          </div>
        </CardBody>
      </Card>

      {skillSuggestions.length > 0 && (
        <Card>
          <CardBody className="space-y-3">
            <h3 className="text-sm font-semibold text-ink">初始技能建议</h3>
            <ul className="space-y-2">
              {skillSuggestions.map((skill) => (
                <li key={skill.name} className="text-sm">
                  <span className="font-medium text-ink">{skill.name}</span>
                  <span className="ml-2 text-xs text-muted">{skill.category}</span>
                  <p className="text-xs text-ink-soft">{skill.description}</p>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody className="space-y-3">
          <h3 className="text-sm font-semibold text-ink">方向建议</h3>
          <ul className="list-inside list-disc text-sm text-ink-soft">
            {directionSuggestions.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </CardBody>
      </Card>

      {goalSuggestions.length > 0 && (
        <Card>
          <CardBody className="space-y-3">
            <h3 className="text-sm font-semibold text-ink">初始目标建议</h3>
            <p className="text-xs text-muted">以下为建议草稿，确认后才会创建；你之后可以随时调整。</p>
            <ul className="space-y-2">
              {goalSuggestions.map((goal) => (
                <li key={goal.title} className="text-sm">
                  <span className="font-medium text-ink">{goal.title}</span>
                  <p className="text-xs text-ink-soft">{goal.description}</p>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
