/**
 * 本地主键 / 幂等键生成。
 *
 * 优先使用 crypto.randomUUID；在非安全上下文（非 localhost 的 http 环境）
 * 或老浏览器下退化为时间戳 + 随机串，避免直接抛错导致写入失败。
 */
export function genId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const rand = () => Math.random().toString(36).slice(2, 10);
  return `${Date.now().toString(36)}-${rand()}${rand().slice(0, 4)}`;
}
