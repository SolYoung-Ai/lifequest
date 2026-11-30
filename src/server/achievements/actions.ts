"use server";

import { createSupabaseServer } from "@/server/supabase/server";
import { ACHIEVEMENT_TIERS, type CustomAchievementInput, type AchievementTier } from "@/lib/achievements/domain";

type ActionResult = { ok: boolean; error?: string };

/** 创建自定义成就（自建即授予，记录解锁时间）。 */
export async function createCustomAchievementAction(
  input: CustomAchievementInput,
): Promise<ActionResult & { id?: string }> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const title = input.title.trim();
  if (!title) return { ok: false, error: "成就名称不能为空。" };
  if (title.length > 80) return { ok: false, error: "成就名称不能超过 80 字。" };
  if (!ACHIEVEMENT_TIERS.includes(input.tier)) return { ok: false, error: "稀有度无效。" };

  const imageUrl = input.imageUrl.trim();
  if (imageUrl && !/^https?:\/\/.+/.test(imageUrl)) return { ok: false, error: "图片链接需以 http:// 或 https:// 开头。" };

  const { data: created, error: insertError } = await supabase
    .from("achievements")
    .insert({
      user_id: user.id,
      code: null,
      title,
      description: input.description.trim() || null,
      icon: null,
      image_url: imageUrl || null,
      tier: input.tier as AchievementTier,
      source_type: "custom",
      source_id: null,
      is_custom: true,
      unlocked_at: new Date().toISOString(),
      status: "active",
    })
    .select("id")
    .single();

  if (insertError || !created) return { ok: false, error: `成就创建失败：${insertError?.message ?? "未知错误"}` };

  // 关联人生事件
  const { data: eventRows } = await supabase.from("life_events").select("id").eq("user_id", user.id);
  const ownedEventIds = new Set((eventRows ?? []).map((e) => e.id as string));
  const linked = input.linkedEventIds.filter((id) => ownedEventIds.has(id));
  if (linked.length > 0) {
    await supabase.from("entity_relations").insert(
      linked.map((eventId) => ({
        user_id: user.id,
        source_type: "achievement",
        source_id: created.id as string,
        target_type: "life_event",
        target_id: eventId,
        relation: "linked",
      })),
    );
  }

  return { ok: true, id: created.id as string };
}

/** 删除自定义成就；预设成就不允许删除。 */
export async function deleteAchievementAction(achievementId: string): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "登录状态已失效，请重新登录。" };

  const { data: existing } = await supabase
    .from("achievements")
    .select("id, user_id, is_custom")
    .eq("id", achievementId)
    .single();
  if (!existing || existing.user_id !== user.id) return { ok: false, error: "成就不存在或无权删除。" };
  if (!existing.is_custom) return { ok: false, error: "预设成就不能删除。" };

  await supabase
    .from("entity_relations")
    .delete()
    .eq("user_id", user.id)
    .eq("source_type", "achievement")
    .eq("source_id", achievementId);

  const { error: deleteError } = await supabase
    .from("achievements")
    .delete()
    .eq("id", achievementId)
    .eq("user_id", user.id);

  if (deleteError) return { ok: false, error: `成就删除失败：${deleteError.message}` };
  return { ok: true };
}
