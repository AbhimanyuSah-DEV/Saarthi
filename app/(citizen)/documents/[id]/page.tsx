"use client";
import { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { PageSkeleton } from "@/components/ui";
import { ReviewScreen } from "@/components/documents/ReviewScreen";
import { useDocumentsPageHelp } from "@/components/documents/pageHelp";

function Inner() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  useDocumentsPageHelp();
  return <ReviewScreen docId={params.id} queue={search.get("review") === "queue"} />;
}

export default function DocumentReviewPage() {
  return <Suspense fallback={<PageSkeleton />}><Inner /></Suspense>;
}
