import type { Metadata } from "next";
import { ScamDetector } from "@/components/help/scam/ScamDetector";

export const metadata: Metadata = { title: "Scam detector" };

export default function HelpScamDetectorPage() {
  return <ScamDetector />;
}
