import { Settings } from "lucide-react";
import { ModulePage } from "@/components/layout/module-page";
import { Card, CardBody } from "@/components/ui/card";
import { LogoutButton } from "@/components/features/settings/logout-button";

export default function SettingsPage() {
  return (
    <ModulePage icon={Settings} title="系统设置" description="偏好、外观、隐私与数据导出管理。">
      <Card>
        <CardBody className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-ink">账号会话</p>
            <p className="mt-0.5 text-xs text-muted">退出后将清除本机登录状态。</p>
          </div>
          <LogoutButton />
        </CardBody>
      </Card>
    </ModulePage>
  );
}
