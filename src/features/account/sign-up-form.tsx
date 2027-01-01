"use client";

import { useActionState, useEffect, useRef } from "react";
import { z } from "zod";
import { primaryButton } from "@/components/button-styles";
import { SubmitButton } from "@/components/submit-button";
import { TextField } from "@/components/text-field";
import { signUp } from "@/features/account/actions";
import { EMAIL_TAKEN_MESSAGE } from "@/features/account/messages";
import { signUpSchema } from "@/features/account/schema";

type FieldErrors = Partial<Record<string, string[]>>;
type State = { displayName: string; email: string; errors: FieldErrors };

async function submit(_previous: State, formData: FormData): Promise<State> {
  // 送信後に React が欄を空にするため、パスワード以外は覚えておいて入れ直す
  const kept = {
    displayName: String(formData.get("displayName") ?? ""),
    email: String(formData.get("email") ?? ""),
  };
  // サーバーでも同じ定義で確認する。ここでの確認は、早く知らせるためのもの
  const input = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!input.success) return { ...kept, errors: z.flattenError(input.error).fieldErrors };

  const result = await signUp(formData);
  if (result.ok) return { ...kept, errors: {} };
  if (result.code === "EMAIL_TAKEN") return { ...kept, errors: { email: [EMAIL_TAKEN_MESSAGE] } };
  return { ...kept, errors: result.fieldErrors ?? {} };
}

export function SignUpForm({ next }: { next: string }) {
  const [state, action] = useActionState(submit, { displayName: "", email: "", errors: {} });
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  return (
    <form
      ref={form}
      action={action}
      noValidate
      className="flex flex-col gap-6 rounded-card border border-line bg-paper p-5"
    >
      <input type="hidden" name="next" value={next} />
      <TextField
        name="displayName"
        label="表示名"
        autoComplete="nickname"
        required
        showRequired
        defaultValue={state.displayName}
        error={state.errors.displayName?.[0]}
      />
      <TextField
        name="email"
        label="メールアドレス"
        hint="メールアドレスはほかの人に表示されません"
        type="email"
        autoComplete="email"
        autoCapitalize="none"
        required
        showRequired
        defaultValue={state.email}
        error={state.errors.email?.[0]}
      />
      <TextField
        name="password"
        label="パスワード"
        hint="8〜128文字"
        type="password"
        autoComplete="new-password"
        required
        showRequired
        error={state.errors.password?.[0]}
      />
      <SubmitButton className={`${primaryButton} w-full`}>登録する</SubmitButton>
    </form>
  );
}
