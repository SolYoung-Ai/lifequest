import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { PageHeader } from "./page-header";
import { EmptyState } from "@/components/ui/empty-state";

interface ModulePageProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  children?: ReactNode;
}

/** 模块页面统一骨架：页头 + 内容区。阶段 1 占位，后续接入真实业务组件。 */
export function ModulePage({ icon, title, description, action, children }: ModulePageProps) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} description={description} action={action} />
      {children ?? <EmptyState icon={icon} title="尚未创建内容" description="该模块将在后续阶段接入真实数据与交互。" />}
    </div>
  );
}
