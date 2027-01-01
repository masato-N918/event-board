"use client";

import { useActionState } from "react";
import { primaryButton } from "@/components/button-styles";
import { Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { TextField } from "@/components/text-field";
import { logIn } from "@/features/account/actions";
import { LOG_IN_MESSAGES } from "@/features/account/messages";

type State = { email: string; message: string | null };

async function submit(_previous: State, formData: FormData): Promise<State> {
  // 送信後に React が欄を空にするため、メールアドレスは覚えておいて入れ直す
  const email = String(formData.get("email") ?? "");
  const result = await logIn(formData);
  if (result.ok) return { email, message: null };
  const isLocked = result.code === "LOGIN_LOCKED";
  return { email, message: LOG_IN_MESSAGES[isLocked ? "LOGIN_LOCKED" : "INVALID_CREDENTIALS"] };
}

export function LogInForm({ next }: { next: string }) {
  const [state, action] = useActionState(submit, { email: "", message: null });
  return (
    <form
      action={action}
      noValidate
      className="flex flex-col gap-6 rounded-card border border-line bg-paper p-5"
    >
      {state.message && <Notice kind="error">{state.message}</Notice>}
      <input type="hidden" name="next" value={next} />
      <TextField
        name="email"
        label="メールアドレス"
        type="email"
        autoComplete="email"
        autoCapitalize="none"
        required
        defaultValue={state.email}
      />
      <TextField
        name="password"
        label="パスワード"
        type="password"
        autoComplete="current-password"
        required
      />
      <SubmitButton className={`${primaryButton} w-full`}>ログイン</SubmitButton>
    </form>
  );
}
