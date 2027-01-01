"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { getCurrentUser } from "@/server/current-user";
import * as likes from "@/server/likes";

const shouldLikeSchema = z.boolean();

export async function setLike(
  eventId: string,
  shouldLike: boolean,
): Promise<ActionResult<{ count: number }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, code: "UNAUTHENTICATED" };

  // 直接呼ばれると、どちらも型のとおりとは限らない
  const input = shouldLikeSchema.safeParse(shouldLike);
  if (!input.success) return { ok: false, code: "VALIDATION_ERROR" };
  const result = await likes.setLike(String(eventId), user.id, input.data);
  revalidatePath("/", "layout");
  return result;
}
