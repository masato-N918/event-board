"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { type NoticeKey, withNotice } from "@/lib/notices";
import { getCurrentUser } from "@/server/current-user";
import * as registrations from "@/server/registrations";

async function run(
  operation: typeof registrations.registerForEvent,
  eventId: unknown,
  notice: NoticeKey,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, code: "UNAUTHENTICATED" };

  // 直接呼ばれると文字列とは限らない
  const id = String(eventId);
  const result = await operation(id, user.id, new Date());
  // 満員などで失敗したときも、画面が古いので最新の状態を表示し直す
  revalidatePath("/", "layout");
  if (!result.ok) return result;
  redirect(withNotice(`/events/${id}`, notice));
}

export async function registerForEvent(eventId: string): Promise<ActionResult> {
  return run(registrations.registerForEvent, eventId, "registered");
}

export async function cancelRegistration(eventId: string): Promise<ActionResult> {
  return run(registrations.cancelRegistration, eventId, "unregistered");
}
