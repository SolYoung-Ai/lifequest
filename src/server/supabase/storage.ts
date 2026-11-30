import type { createSupabaseServer } from "@/server/supabase/server";

type SupabaseServer = Awaited<ReturnType<typeof createSupabaseServer>>;

/**
 * 为私有桶 'attachments' 中的对象路径批量签发短时签名 URL。
 * 签名在服务端完成，前端只拿到可直接访问的临时链接；不落公开地址。
 */
export async function resolveSignedUrls(
  supabase: SupabaseServer,
  paths: string[],
): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (unique.length === 0) return new Map();

  const { data } = await supabase.storage.from("attachments").createSignedUrls(unique, 3600);
  const map = new Map<string, string>();
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) map.set(item.path, item.signedUrl);
  }
  return map;
}

/**
 * 批量删除私有桶中的附件对象。
 * 尽力而为：存储删除失败只记录服务端日志，不阻断业务主流程（避免对象残留
 * 导致删除动作回滚）；后续可由孤儿文件巡检任务兜底回收。
 */
export async function removeStorageObjects(
  supabase: SupabaseServer,
  paths: string[],
): Promise<void> {
  // 仅清理桶内对象路径，排除外链（http/https）地址
  const unique = [
    ...new Set(paths.filter((p): p is string => Boolean(p) && !/^https?:\/\//i.test(p))),
  ];
  if (unique.length === 0) return;
  const { error } = await supabase.storage.from("attachments").remove(unique);
  if (error) {
    console.error("[storage] 删除附件对象失败:", error.message, unique);
  }
}
