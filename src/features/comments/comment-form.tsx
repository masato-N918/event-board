"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { primaryButton } from "@/components/button-styles";
import { Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { TextAreaField } from "@/components/text-field";
import { useFocusFirstError } from "@/components/use-focus-first-error";
import { createComment } from "@/features/comments/actions";
import { getCreateCommentErrorMessage } from "@/features/comments/messages";
import { COMMENT_MAX } from "@/features/comments/schema";
import { buildAuthUrl } from "@/lib/safe-next-path";

type State = { body: string; error?: string; message?: string };

export function CommentForm({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [state, action] = useActionState(submit, { body: "" });
  const form = useFocusFirstError(state);

  async function submit(_previous: State, formData: FormData): Promise<State> {
    // 送信後に React が欄を空にするため、失敗したときは入力した内容を入れ直す
    const body = String(formData.get("body") ?? "");
    const result = await createComment(eventId, formData);
    if (result.ok) return { body: "" };
    if (result.code === "VALIDATION_ERROR") return { body, error: result.fieldErrors?.body?.[0] };
    if (result.code === "UNAUTHENTICATED") {
      router.push(buildAuthUrl("/login", `/events/${eventId}`));
      return { body };
    }
    return { body, message: getCreateCommentErrorMessage(result.code) };
  }

  return (
    <form ref={form} action={action} noValidate className="space-y-3">
      {state.message && <Notice kind="error">{state.message}</Notice>}
      <TextAreaField
        name="body"
        label="コメントを書く"
        rows={3}
        required
        maxCharacters={COMMENT_MAX}
        defaultValue={state.body}
        error={state.error}
      />
      <SubmitButton className={primaryButton}>コメントする</SubmitButton>
    </form>
  );
}
