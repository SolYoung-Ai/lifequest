import { LocalStore, STORE_NAMES } from "./db";

const BACKUP_APP = "LifeX";
const BACKUP_FORMAT_VERSION = 1;

export interface BackupMeta {
  app: string;
  formatVersion: number;
  exportedAt: string;
}

export interface BackupPackage {
  meta: BackupMeta;
  data: Record<string, unknown[]>;
}

/** 导出全部本地数据为带元数据的备份包，用于备份。 */
export async function exportData(): Promise<BackupPackage> {
  const data: Record<string, unknown[]> = {};
  for (const name of STORE_NAMES) {
    const store = new LocalStore<{ id: string }>(name);
    data[name] = await store.list();
  }
  return {
    meta: { app: BACKUP_APP, formatVersion: BACKUP_FORMAT_VERSION, exportedAt: new Date().toISOString() },
    data,
  };
}

/**
 * 从备份包恢复：先清空各表，再逐条写入。
 * 兼容两种结构：新格式 `{ meta, data }` 与旧格式纯表结构对象。
 * 校验失败抛出带说明的 Error，由调用方提示用户。
 */
export async function importData(input: unknown): Promise<void> {
  const data = parseBackup(input);
  for (const name of STORE_NAMES) {
    const store = new LocalStore<{ id: string }>(name);
    await store.clear();
    const rows = Array.isArray(data[name]) ? data[name] : [];
    for (const row of rows) {
      await store.put(row as { id: string });
    }
  }
}

/** 解析并校验备份文件，返回各表行数组；非 LifeX / 结构损坏时抛错。 */
export function parseBackup(input: unknown): Record<string, unknown[]> {
  if (!input || typeof input !== "object") {
    throw new Error("备份文件不是有效的 JSON 对象");
  }
  const obj = input as Record<string, unknown>;

  let raw: Record<string, unknown>;
  if (obj.data && typeof obj.data === "object") {
    const meta = (obj.meta ?? {}) as Record<string, unknown>;
    if (typeof meta.app === "string" && meta.app !== BACKUP_APP) {
      throw new Error("备份文件不属于 LifeX，已拒绝导入");
    }
    raw = obj.data as Record<string, unknown>;
  } else {
    // 兼容旧版：直接以表结构对象作为数据体。
    raw = obj;
  }

  for (const key of Object.keys(raw)) {
    if (!Array.isArray(raw[key])) {
      throw new Error(`备份字段「${key}」不是数组，文件可能已损坏`);
    }
  }
  return raw as Record<string, unknown[]>;
}
