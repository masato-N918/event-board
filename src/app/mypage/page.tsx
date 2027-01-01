import type { Metadata } from "next";
import { NarrowPage } from "@/components/narrow-page";
import { requireUser } from "@/server/current-user";

export const metadata: Metadata = { title: "マイページ" };

// 仮の画面。中身は段階7で作る
export default async function Page() {
  await requireUser("/mypage");
  return (
    <NarrowPage title="マイページ">
      <p>準備中です。</p>
    </NarrowPage>
  );
}
