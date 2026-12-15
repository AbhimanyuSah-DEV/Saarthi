import { AuthGuard } from "@/components/layout/AuthGuard";
import { AdminShell } from "@/components/admin/AdminShell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AuthGuard roles={["admin", "officer"]}><AdminShell>{children}</AdminShell></AuthGuard>;
}
