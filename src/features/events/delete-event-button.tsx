"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { Notice } from "@/components/notice";
import { cancelEvent } from "@/features/events/actions";
import { getEventErrorMessage } from "@/features/events/messages";
import { buildAuthUrl } from "@/lib/safe-next-path";

export function DeleteEventButton({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [message, action] = useActionState(async () => {
    const result = await cancelEvent(eventId);
    if (result.ok) return null;
    if (result.code === "UNAUTHENTICATED") {
      router.push(buildAuthUrl("/login", window.location.pathname));
      return null;
    }
    return getEventErrorMessage(result.code);
  }, null);

  return (
    <ConfirmButton
      label="削除"
      title="このイベントを削除しますか？"
      confirmLabel="削除する"
      action={action}
    >
      <p>
        元に戻すことはできません。申込済みの人とお気に入りに入れた人のマイページには「開催中止」と表示されます。
      </p>
      {message && <Notice kind="error">{message}</Notice>}
    </ConfirmButton>
  );
}
