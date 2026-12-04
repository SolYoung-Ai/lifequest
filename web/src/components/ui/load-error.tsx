import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "./button";

interface LoadErrorProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

/** 页面数据加载失败时的兜底提示，带重试入口，避免静默白屏。 */
export function LoadError({
  title = "加载失败",
  description = "本机数据读取异常，请检查浏览器存储权限后重试。",
  onRetry,
}: LoadErrorProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-dashed border-line px-6 py-12 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-button border border-line bg-surface-2">
        <AlertCircle className="h-5 w-5 text-down" />
      </span>
      <div>
        <p className="text-sm font-semibold text-text">{title}</p>
        <p className="mt-0.5 max-w-xs text-xs text-muted">{description}</p>
      </div>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" /> 重试
        </Button>
      )}
    </div>
  );
}
