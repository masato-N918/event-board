"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { getCurrentUser } from "@/server/current-user";
import * as favorites from "@/server/favorites";

const shouldSaveSchema = z.boolean();

export async function setFavorite(eventId: string, shouldSave: boolean): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, code: "UNAUTHENTICATED" };

  // 直接呼ばれると、どちらも型のとおりとは限らない
  const input = shouldSaveSchema.safeParse(shouldSave);
  if (!input.success) return { ok: false, code: "VALIDATION_ERROR" };
  const result = await favorites.setFavorite(String(eventId), user.id, input.data);
  revalidatePath("/", "layout");
  return result;
}
