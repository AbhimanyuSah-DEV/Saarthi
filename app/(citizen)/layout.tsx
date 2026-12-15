import { AuthGuard } from "@/components/layout/AuthGuard";
import { CitizenShell } from "@/components/layout/CitizenShell";

export default function CitizenLayout({ children }: { children: React.ReactNode }) {
  return <AuthGuard roles={["citizen"]}><CitizenShell>{children}</CitizenShell></AuthGuard>;
}
