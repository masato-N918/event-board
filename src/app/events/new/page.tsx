import type { Metadata } from "next";
import { NarrowPage } from "@/components/narrow-page";
import { requireUser } from "@/server/current-user";

export const metadata: Metadata = { title: "イベントを投稿" };

// 仮の画面。中身は段階6で作る
export default async function Page() {
  await requireUser("/events/new");
  return (
    <NarrowPage title="イベントを投稿">
      <p>準備中です。</p>
    </NarrowPage>
  );
}
