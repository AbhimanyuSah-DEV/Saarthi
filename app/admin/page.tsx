"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { DashboardView } from "@/components/admin/DashboardView";
import { useSession } from "@/store/session";

export default function AdminDashboardPage() {
  const role = useSession((s) => s.user?.role);
  const router = useRouter();
  useEffect(() => { if (role === "officer") router.replace("/admin/applications"); }, [role, router]);
  if (role === "officer") return null;
  return <DashboardView />;
}
