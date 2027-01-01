import "server-only";
import type { EventInput } from "@/features/events/schema";
import type { ActionResult } from "@/lib/action-result";
import type { EventCategory } from "@/lib/event-category";
import { isUuid } from "@/lib/uuid";
import { getDb } from "@/server/db";

export type EventDetail = {
  id: string;
  title: string;
  description: string;
  category: EventCategory;
  startsAt: Date;
  endsAt: Date;
  location: string;
  capacity: number;
  registrationCount: number;
  registrationDeadline: Date;
  organizer: { id: string; displayName: string };
};

/** 入力は `createEventSchema` で検査したものを渡す。 */
export async function createEvent(userId: string, input: EventInput): Promise<{ id: string }> {
  return getDb().event.create({
    data: { ...input, organizerId: userId },
    select: { id: true },
  });
}

/** 削除されたイベントは、ないものとして `null` を返す。 */
export async function getEvent(id: string): Promise<EventDetail | null> {
  if (!isUuid(id)) return null;
  return getDb().event.findUnique({
    where: { id, canceledAt: null },
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      startsAt: true,
      endsAt: true,
      location: true,
      capacity: true,
      registrationCount: true,
      registrationDeadline: true,
      organizer: { select: { id: true, displayName: true } },
    },
  });
}

/** 編集・削除できるイベントを返す。できないときは、その理由を返す。 */
export async function getEditableEvent(
  id: string,
  userId: string,
  now: Date,
): Promise<ActionResult<EventDetail>> {
  const event = await getEvent(id);
  if (!event) return { ok: false, code: "NOT_FOUND" };
  if (event.organizer.id !== userId) return { ok: false, code: "FORBIDDEN" };
  if (now >= event.startsAt) return { ok: false, code: "EVENT_STARTED" };
  return { ok: true, data: event };
}

/** 事前の確認のあとで状態が変わっても守れるよう、更新の条件にも含める。 */
const editableBy = (id: string, userId: string, now: Date) => ({
  id,
  organizerId: userId,
  canceledAt: null,
  startsAt: { gt: now },
});

export async function updateEvent(
  id: string,
  userId: string,
  input: EventInput,
  now: Date,
): Promise<ActionResult> {
  if (!isUuid(id)) return { ok: false, code: "NOT_FOUND" };
  const { count } = await getDb().event.updateMany({
    where: { ...editableBy(id, userId, now), registrationCount: { lte: input.capacity } },
    data: input,
  });
  if (count === 1) return { ok: true, data: undefined };

  const current = await getEditableEvent(id, userId, now);
  // 主催者・開始前・未削除のどれにも問題がなければ、残る条件は定員だけ
  return current.ok ? { ok: false, code: "CAPACITY_BELOW_COUNT" } : current;
}

/** 行は残し、削除した日時を入れる。申込済みの人のマイページに「開催中止」と出すため。 */
export async function cancelEvent(id: string, userId: string, now: Date): Promise<ActionResult> {
  if (!isUuid(id)) return { ok: false, code: "NOT_FOUND" };
  const { count } = await getDb().event.updateMany({
    where: editableBy(id, userId, now),
    data: { canceledAt: now },
  });
  if (count === 1) return { ok: true, data: undefined };

  const current = await getEditableEvent(id, userId, now);
  // 開始や削除の状態は元に戻らないため、ここで「できる」になることはない
  if (current.ok) throw new Error("イベントを削除できませんでした");
  return current;
}
