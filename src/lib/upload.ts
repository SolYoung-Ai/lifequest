import { createSupabaseBrowser } from "@/server/supabase/browser";

/** 允许上传的图片类型白名单。 */
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;

/** 单张图片大小上限：5MB。 */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** 上传前校验文件类型与大小；不通过返回中文错误信息。 */
export function validateImageFile(file: File): { ok: true } | { ok: false; error: string } {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return { ok: false, error: "仅支持 JPG / PNG / WebP / GIF 图片。" };
  }
  if (file.size === 0) return { ok: false, error: "图片内容为空，请重新选择。" };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "图片大小不能超过 5MB。" };
  return { ok: true };
}

/**
 * 上传附件图片到 Supabase 私有桶 'attachments'，返回存储对象路径。
 * 不落公开地址；读取时由服务端签发短时签名 URL。
 * 上传前先做类型与大小校验，校验失败抛出带中文提示的错误。
 */
export async function uploadAttachment(file: File, ownerType: "guide" | "life_event"): Promise<string> {
  const validation = validateImageFile(file);
  if (!validation.ok) throw new Error(validation.error);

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
