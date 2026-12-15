import { AuthGuard } from "@/components/layout/AuthGuard";
import { OperatorShell } from "@/components/operator/OperatorShell";

export default function OperatorLayout({ children }: { children: React.ReactNode }) {
  return <AuthGuard roles={["operator"]}><OperatorShell>{children}</OperatorShell></AuthGuard>;
}
