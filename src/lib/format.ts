/** 日期 / 时间展示格式化（服务端与客户端共用）。 */

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "未设定";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "未设定";
  return date.toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" });
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
