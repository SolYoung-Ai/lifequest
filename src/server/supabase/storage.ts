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
