import type { Metadata } from "next";
import { AssistanceLocator } from "@/components/help/assistance/AssistanceLocator";

export const metadata: Metadata = { title: "Find assistance" };

export default function HelpAssistanceLocatorPage() {
  return <AssistanceLocator />;
}
