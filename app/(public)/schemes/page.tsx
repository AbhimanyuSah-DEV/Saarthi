"use client";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui";
import { SchemesCatalogue } from "@/components/schemes/SchemesCatalogue";

export default function SchemesPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-[1440px] px-4 py-8 md:px-8"><PageSkeleton /></div>}>
      <SchemesCatalogue />
    </Suspense>
  );
}
