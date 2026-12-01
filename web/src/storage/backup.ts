import { LocalStore, STORE_NAMES } from "./db";

/** 导出全部本地数据为 JSON，用于备份。 */
export async function exportData(): Promise<Record<string, unknown[]>> {
  const out: Record<string, unknown[]> = {};
  for (const name of STORE_NAMES) {
    const store = new LocalStore<{ id: string }>(name);
    out[name] = await store.list();
  }
  return out;
}

/** 从 JSON 备份恢复：先清空各表，再逐条写入。 */
export async function importData(data: Record<string, unknown[]>): Promise<void> {
  for (const name of STORE_NAMES) {
    const store = new LocalStore<{ id: string }>(name);
    await store.clear();
    const rows = Array.isArray(data[name]) ? data[name] : [];
    for (const row of rows) {
      await store.put(row as { id: string });
    }
  }
}
