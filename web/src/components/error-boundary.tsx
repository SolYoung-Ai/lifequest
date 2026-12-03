import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import { Button, EmptyState } from "@/components/ui";
import { navigate } from "@/lib/router";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

/**
 * 全局错误边界：捕获子树渲染期异常，避免整页白屏。
 * 本地单机版不接远端上报，仅在控制台留痕便于排查。
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: unknown): State {
    const message = error instanceof Error ? error.message : String(error);
    return { hasError: true, message };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("[LifeX ErrorBoundary]", error, info.componentStack);
  }

  private reset = () => this.setState({ hasError: false, message: "" });

  private goHome = () => {
    this.reset();
    navigate("#/");
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="flex min-h-screen items-center justify-center bg-bg px-4">
        <EmptyState
          icon={AlertTriangle}
          title="页面出了点问题"
          description={
            this.state.message
              ? `错误信息：${this.state.message}`
              : "内容加载失败，可重试或返回首页。"
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" onClick={this.reset}>
                <RefreshCw className="h-3.5 w-3.5" /> 重试
              </Button>
              <Button size="sm" variant="outline" onClick={this.goHome}>
                <Home className="h-3.5 w-3.5" /> 返回首页
              </Button>
            </div>
          }
        />
      </div>
    );
  }
}
