import { Construction } from "lucide-react";
import { EmptyState } from "@/components/ui";

interface ModulePlaceholderProps {
  title: string;
}

/** 模块接入前的占位页：后续逐模块替换为真实看板。 */
export function ModulePlaceholder({ title }: ModulePlaceholderProps) {
  return (
    <EmptyState
      icon={Construction}
      title={title}
      description="该模块正在迁入本地版，业务规则与数据层就绪后接入。"
    />
  );
}
