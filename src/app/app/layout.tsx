import { AppShell } from "@/components/layout/app-shell";

export default function AppLayout({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return <AppShell aside={aside}>{children}</AppShell>;
}
