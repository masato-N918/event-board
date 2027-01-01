"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { commentSchema } from "@/features/comments/schema";
import type { ActionResult } from "@/lib/action-result";
import { withNotice } from "@/lib/notices";
import * as comments from "@/server/comments";
import { getCurrentUser } from "@/server/current-user";

export async function createComment(eventId: string, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, code: "UNAUTHENTICATED" };

  const input = commentSchema.safeParse({ body: formData.get("body") });
  if (!input.success) {
    const { fieldErrors } = z.flattenError(input.error);
    return { ok: false, code: "VALIDATION_ERROR", fieldErrors };
  }
  // 直接呼ばれると文字列とは限らない
  const id = String(eventId);
  const result = await comments.createComment(id, user.id, input.data.body);
  if (!result.ok) return result;
  revalidatePath("/", "layout");
  // 新しいコメントは1ページ目の先頭に出る
  redirect(withNotice(`/events/${id}`, "commented"));
}

export async function deleteComment(commentId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, code: "UNAUTHENTICATED" };

  const result = await comments.deleteComment(String(commentId), user.id);
  if (!result.ok) return result;
  revalidatePath("/", "layout");
  redirect(withNotice(`/events/${result.data.eventId}`, "uncommented"));
}
