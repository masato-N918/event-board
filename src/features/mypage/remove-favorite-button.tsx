"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { secondaryButton } from "@/components/button-styles";
import { Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { setFavorite } from "@/features/favorites/actions";
import { getFavoriteErrorMessage } from "@/features/favorites/messages";
import { withNotice } from "@/lib/notices";
import { buildAuthUrl } from "@/lib/safe-next-path";

type Props = {
  event: { id: string; title: string };
  /** いま見ている一覧の URL。外したあとも同じ一覧に戻す */
  listUrl: string;
};

/** 開催中止のイベントは詳細を開けないため、マイページで外せるようにする。 */
export function RemoveFavoriteButton({ event, listUrl }: Props) {
  const router = useRouter();
  const [message, action] = useActionState(async () => {
    const result = await setFavorite(event.id, false);
    if (result.ok) {
      router.replace(withNotice(listUrl, "unfavorited"));
      return null;
    }
    if (result.code === "UNAUTHENTICATED") {
      router.push(buildAuthUrl("/login", listUrl));
      return null;
    }
    return getFavoriteErrorMessage(result.code);
  }, null);

  return (
    <form action={action} className="space-y-3">
      <SubmitButton className={`${secondaryButton} w-full`}>
        {/* 同じボタンが並ぶため、読み上げではどのイベントかも伝える */}
        <span className="sr-only">「{event.title}」を</span>お気に入りから外す
      </SubmitButton>
      {message && <Notice kind="error">{message}</Notice>}
    </form>
  );
}
