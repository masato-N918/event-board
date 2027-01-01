import type { Metadata } from "next";
import Link from "next/link";
import { primaryButton } from "@/components/button-styles";
import { MessagePage } from "@/components/message-page";

export const metadata: Metadata = { title: "ページが見つかりません" };

export default function NotFound() {
  return (
    <MessagePage title="ページが見つかりません">
      <Link href="/" className={primaryButton}>
        イベント一覧へ
      </Link>
    </MessagePage>
  );
}
