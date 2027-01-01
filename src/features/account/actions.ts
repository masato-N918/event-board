"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { logInSchema, signUpSchema } from "@/features/account/schema";
import type { ActionResult } from "@/lib/action-result";
import { getSafeNextPath } from "@/lib/safe-next-path";
import { authenticate, registerUser } from "@/server/account";
import { endSession, setSessionCookie } from "@/server/current-user";

export async function signUp(formData: FormData): Promise<ActionResult> {
  const input = signUpSchema.safeParse({
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!input.success) {
    const { fieldErrors } = z.flattenError(input.error);
    return { ok: false, code: "VALIDATION_ERROR", fieldErrors };
  }

  const result = await registerUser(input.data, new Date());
  if (!result.ok) return result;
  await setSessionCookie(result.data);
  redirect(getSafeNextPath(formData.get("next")));
}

export async function logIn(formData: FormData): Promise<ActionResult> {
  const input = logInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!input.success) return { ok: false, code: "INVALID_CREDENTIALS" };

  const result = await authenticate(input.data, new Date());
  if (!result.ok) return result;
  await setSessionCookie(result.data);
  redirect(getSafeNextPath(formData.get("next")));
}

/** 未ログインで呼ばれても失敗にしない。 */
export async function logOut(): Promise<void> {
  await endSession();
  redirect("/");
}
