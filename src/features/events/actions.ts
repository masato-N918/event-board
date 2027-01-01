"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createEventSchema, type EventInput } from "@/features/events/schema";
import type { ActionResult } from "@/lib/action-result";
import { type NoticeKey, withNotice } from "@/lib/notices";
import { getCurrentUser } from "@/server/current-user";
import * as events from "@/server/events";

function parseInput(
  formData: FormData,
  now: Date,
  currentDeadline?: Date,
): ActionResult<EventInput> {
  const input = createEventSchema({ now, currentDeadline }).safeParse(Object.fromEntries(formData));
  if (input.success) return { ok: true, data: input.data };
  const { fieldErrors } = z.flattenError(input.error);
  return { ok: false, code: "VALIDATION_ERROR", fieldErrors };
}

/** ブラウザに残っている古い画面を捨ててから移る。「戻る」で変更前の内容を見せないため。 */
function finish(path: string, notice: NoticeKey): never {
  revalidatePath("/", "layout");
  redirect(withNotice(path, notice));
}

export async function createEvent(formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, code: "UNAUTHENTICATED" };

  const input = parseInput(formData, new Date());
  if (!input.ok) return input;
  const { id } = await events.createEvent(user.id, input.data);
  finish(`/events/${id}`, "created");
}

export async function updateEvent(eventId: string, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, code: "UNAUTHENTICATED" };

  const now = new Date();
  // 直接呼ばれると文字列とは限らない
  const event = await events.getEditableEvent(String(eventId), user.id, now);
  if (!event.ok) return event;
  const input = parseInput(formData, now, event.data.registrationDeadline);
  if (!input.ok) return input;
  const result = await events.updateEvent(event.data.id, user.id, input.data, now);
  if (!result.ok) return result;
  finish(`/events/${event.data.id}`, "updated");
}

export async function cancelEvent(eventId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, code: "UNAUTHENTICATED" };

  const result = await events.cancelEvent(String(eventId), user.id, new Date());
  if (!result.ok) return result;
  finish("/mypage", "deleted");
}
