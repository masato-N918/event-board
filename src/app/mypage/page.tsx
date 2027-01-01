import type { Metadata } from "next";
import { FlashNotice } from "@/components/flash-notice";
import { NarrowPage } from "@/components/narrow-page";
import { getNotice } from "@/lib/notices";
import { requireUser } from "@/server/current-user";

export const metadata: Metadata = { title: "マイページ" };

// 仮の画面。中身は段階7で作る
export default async function Page({ searchParams }: PageProps<"/mypage">) {
  await requireUser("/mypage");
  const notice = getNotice((await searchParams).notice);
  return (
    <NarrowPage title="マイページ">
      {notice && <FlashNotice message={notice} />}
      <p>準備中です。</p>
    </NarrowPage>
  );
}
