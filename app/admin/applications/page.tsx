"use client";
import { Suspense } from "react";
import { OfficerWorkspace } from "@/components/admin/OfficerWorkspace";
import { PageSkeleton } from "@/components/ui/Feedback";

export default function AdminApplicationsPage() {
  return <Suspense fallback={<PageSkeleton />}><OfficerWorkspace /></Suspense>;
}
