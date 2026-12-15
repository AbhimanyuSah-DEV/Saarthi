import type { Metadata } from "next";
import { NoticeInterpreter } from "@/components/help/notice/NoticeInterpreter";

export const metadata: Metadata = { title: "Notice interpreter" };

export default function HelpNoticeInterpreterPage() {
  return <NoticeInterpreter />;
}
