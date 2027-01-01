import "server-only";
import type { ActionResult } from "@/lib/action-result";
import { isUuid } from "@/lib/uuid";
import { getDb } from "@/server/db";

export async function isFavorite(eventId: string, userId: string): Promise<boolean> {
  const row = await getDb().eventFavorite.findUnique({
    where: { eventId_userId: { eventId, userId } },
    select: { userId: true },
  });
  return row !== null;
}

/** 指定した状態にする。「反転」ではないため、何度送っても結果は同じになる。 */
export async function setFavorite(
  eventId: string,
  userId: string,
  shouldSave: boolean,
): Promise<ActionResult> {
  if (!isUuid(eventId)) return { ok: false, code: "NOT_FOUND" };
  const db = getDb();
  if (!shouldSave) {
    // 開催中止のイベントも外せるよう、イベントの状態は確かめない
    await db.eventFavorite.deleteMany({ where: { eventId, userId } });
    return { ok: true, data: undefined };
  }
  const event = await db.event.findUnique({
    where: { id: eventId, canceledAt: null },
    select: { id: true },
  });
  if (!event) return { ok: false, code: "NOT_FOUND" };
  await db.eventFavorite.createMany({ data: { eventId, userId }, skipDuplicates: true });
  return { ok: true, data: undefined };
}
