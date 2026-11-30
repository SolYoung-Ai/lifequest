import { createSupabaseBrowser } from "@/server/supabase/browser";

/**
 * 上传附件图片到 Supabase 私有桶 'attachments'，返回存储对象路径。
 * 不落公开地址；读取时由服务端签发短时签名 URL。
 */
export async function uploadAttachment(file: File, ownerType: "guide" | "life_event"): Promise<string> {
  const supabase = createSupabaseBrowser();
  const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${ownerType}/${crypto.randomUUID()}.${ext || "bin"}`;

  const { error } = await supabase.storage.from("attachments").upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return path;
}
