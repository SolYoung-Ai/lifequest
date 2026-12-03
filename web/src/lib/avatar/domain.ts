/**
 * AVATAR 角色外观领域模型（纯类型与预设目录，不含数据读写）。
 *
 * 第一版为 2D 预设外观组合：发型 / 发色 / 服装 / 配饰 / 背景可独立选择、
 * 组合后整体保存到本地档案，再次进入时按保存值恢复；不开发 3D 编辑器。
 * 角色信息与认证信息分开管理：外观只落在本地 profile，不写入任何账号凭证。
 */

export interface AvatarOption {
  key: string;
  label: string;
}

export const HAIR_STYLES: AvatarOption[] = [
  { key: "short", label: "短发" },
  { key: "medium", label: "中发" },
  { key: "long", label: "长发" },
  { key: "buzz", label: "寸头" },
  { key: "bun", label: "丸子头" },
];

export const HAIR_COLORS: AvatarOption[] = [
  { key: "black", label: "黑色" },
  { key: "brown", label: "棕色" },
  { key: "blond", label: "金色" },
  { key: "gray", label: "灰色" },
  { key: "dyed", label: "染彩" },
];

export const OUTFITS: AvatarOption[] = [
  { key: "hoodie", label: "卫衣" },
  { key: "shirt", label: "衬衫" },
  { key: "jacket", label: "夹克" },
  { key: "robe", label: "长袍" },
  { key: "suit", label: "西装" },
];

export const ACCESSORIES: AvatarOption[] = [
  { key: "none", label: "无" },
  { key: "glasses", label: "眼镜" },
  { key: "earring", label: "耳饰" },
  { key: "hat", label: "帽子" },
  { key: "scarf", label: "围巾" },
];

export const BACKGROUNDS: AvatarOption[] = [
  { key: "plain", label: "纯色" },
  { key: "studio", label: "工作室" },
  { key: "home", label: "居家" },
  { key: "outdoor", label: "户外" },
  { key: "night", label: "夜色" },
];

/** 已保存的外观组合（各组件键；空值表示未选择）。 */
export interface AvatarLook {
  hairStyle: string | null;
  hairColor: string | null;
  outfit: string | null;
  accessory: string | null;
  background: string | null;
  avatarImageUrl: string | null;
  avatarKey: string | null;
}

export const EMPTY_LOOK: AvatarLook = {
  hairStyle: null,
  hairColor: null,
  outfit: null,
  accessory: null,
  background: null,
  avatarImageUrl: null,
  avatarKey: null,
};

function labelOf(options: AvatarOption[], key: string | null): string | null {
  if (!key) return null;
  return options.find((o) => o.key === key)?.label ?? key;
}

/** 把组合翻译成可读的展示标签（用于装备展示与预览说明）。 */
export function describeLook(look: AvatarLook): string[] {
  return [
    labelOf(HAIR_STYLES, look.hairStyle),
    labelOf(HAIR_COLORS, look.hairColor),
    labelOf(OUTFITS, look.outfit),
    look.accessory && look.accessory !== "none" ? labelOf(ACCESSORIES, look.accessory) : null,
    labelOf(BACKGROUNDS, look.background),
  ].filter((v): v is string => Boolean(v));
}
