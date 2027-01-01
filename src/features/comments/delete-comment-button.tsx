"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { Notice } from "@/components/notice";
import { deleteComment } from "@/features/comments/actions";
import { getDeleteCommentErrorMessage } from "@/features/comments/messages";
import { buildAuthUrl } from "@/lib/safe-next-path";

export function DeleteCommentButton({ commentId }: { commentId: string }) {
  const router = useRouter();
  const [message, action] = useActionState(async () => {
    const result = await deleteComment(commentId);
    if (result.ok) return null;
    if (result.code === "UNAUTHENTICATED") {
      router.push(buildAuthUrl("/login", window.location.pathname));
      return null;
    }
    return getDeleteCommentErrorMessage(result.code);
  }, null);

  return (
    <ConfirmButton
      label={
        <>
          <span className="sr-only">自分のコメントを</span>削除
        </>
      }
      title="このコメントを削除しますか？"
      confirmLabel="削除する"
      action={action}
      className="min-h-11 cursor-pointer px-2 text-danger underline"
    >
      {message && <Notice kind="error">{message}</Notice>}
    </ConfirmButton>
  );
}
