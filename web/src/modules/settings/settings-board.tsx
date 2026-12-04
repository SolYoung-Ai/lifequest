import { useEffect, useRef, useState } from "react";
import { Save, Download, Upload, Bot, ShieldCheck, Database } from "lucide-react";
import { getSettings, saveSettings, type AppSettings } from "@/storage/services";
import { exportData, importData } from "@/storage/backup";
import { Button, Input, Card, CardBody } from "@/components/ui";

export function SettingsBoard() {
  const [settings, setSettings] = useState<AppSettings>({ aiBaseUrl: "", aiModel: "", aiApiKey: "" });
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageIsError, setMessageIsError] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void getSettings()
      .then(setSettings)
      .catch(() => {
        // 读取失败时保留默认配置，避免未捕获异常。
      });
  }, []);

  function set<K extends keyof AppSettings>(key: K, value: string) {
    setSettings((s) => ({ ...s, [key]: value }));
  }

  async function handleSave() {
    await saveSettings(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  async function handleExport() {
    const data = await exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lifex-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const confirmed = window.confirm("导入会清空并覆盖当前本机全部数据，建议先导出一份备份。确定继续？");
      if (!confirmed) {
        e.target.value = "";
        return;
      }
      await importData(parsed);
      setMessage("导入完成，页面数据已恢复。");
      setMessageIsError(false);
    } catch (err) {
      const reason = err instanceof Error && err.message ? err.message : "文件格式不正确";
      setMessage(`导入失败：${reason}`);
      setMessageIsError(true);
    } finally {
      e.target.value = "";
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-text">系统设置</h1>
        <p className="mt-0.5 text-xs text-muted">本地单机应用：数据存于本机浏览器，AI 由你自己接入兼容接口。</p>
      </div>

      <Card>
        <div className="flex items-center gap-2 border-b border-line px-5 py-4">
          <Bot className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-bold text-text">AI 接入配置</h3>
        </div>
        <CardBody className="space-y-4">
          <p className="text-xs text-muted">
            填写 OpenAI 兼容接口的地址、模型名与你的 API Key；配置只保存在本机，不会上传。Key 不会经过任何第三方代理。
          </p>
          <Input
            label="接口地址（Base URL）"
            placeholder="https://api.example.com/v1"
            value={settings.aiBaseUrl}
            onChange={(e) => set("aiBaseUrl", e.target.value)}
          />
          <Input label="模型名" placeholder="例如 gpt-4o-mini / deepseek-chat" value={settings.aiModel} onChange={(e) => set("aiModel", e.target.value)} />
          <Input
            label="API Key"
            type="password"
            placeholder="sk-..."
            value={settings.aiApiKey}
            onChange={(e) => set("aiApiKey", e.target.value)}
          />
          <div className="flex items-center gap-3">
            <Button onClick={handleSave}>
              <Save className="h-4 w-4" /> 保存配置
            </Button>
            {saved && <span className="text-xs text-up">已保存到本地</span>}
          </div>
        </CardBody>
      </Card>

      <Card>
        <div className="flex items-center gap-2 border-b border-line px-5 py-4">
          <Database className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-bold text-text">数据备份</h3>
        </div>
        <CardBody className="space-y-3">
          <p className="text-xs text-muted">导出全部本地数据为 JSON；更换设备或清理浏览器前建议先备份。</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4" /> 导出 JSON
            </Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" /> 导入 JSON
            </Button>
            <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={handleImportFile} />
          </div>
          {message && (
            <p className={`text-xs ${messageIsError ? "text-down" : "text-up"}`}>{message}</p>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardBody className="flex items-start gap-2 text-xs text-muted">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p>本应用为开源本地单机版本：无登录、无服务端用户数据，所有记录仅存储在当前设备浏览器中。后续打包为桌面安装包后，可直接离线使用。</p>
        </CardBody>
      </Card>
    </div>
  );
}
