"use client";

import { useRouter } from "next/navigation";
import { useActionState, useRef } from "react";
import { dangerButton, secondaryButton } from "@/components/button-styles";
import { Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { cancelEvent } from "@/features/events/actions";
import { getEventErrorMessage } from "@/features/events/messages";
import { buildAuthUrl } from "@/lib/safe-next-path";

export function DeleteEventButton({ eventId }: { eventId: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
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
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className={`${dangerButton} w-full`}
      >
        削除
      </button>
      {/* Esc で閉じることと、閉じたあと元のボタンに戻ることは、dialog の標準の動き */}
      <dialog
        ref={dialog}
        aria-labelledby="delete-title"
        className="m-auto w-[min(100%-2rem,28rem)] space-y-4 rounded-card p-6 text-ink backdrop:bg-ink/55"
      >
        <h2 id="delete-title" className="text-xl font-bold">
          このイベントを削除しますか？
        </h2>
        <p>
          元に戻すことはできません。申込済みの人とお気に入りに入れた人のマイページには「開催中止」と表示されます。
        </p>
        {message && <Notice kind="error">{message}</Notice>}
        <form action={action} className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={() => dialog.current?.close()} className={secondaryButton}>
            やめる
          </button>
          <SubmitButton className={dangerButton}>削除する</SubmitButton>
        </form>
      </dialog>
    </>
  );
}
