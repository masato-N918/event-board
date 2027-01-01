import "server-only";
import type { ActionResult } from "@/lib/action-result";
import { isUuid } from "@/lib/uuid";
import { getDb } from "@/server/db";

export type Likes = { count: number; isLiked: boolean };

/** 件数と、自分が付けたかどうかだけを返す。誰が付けたかは、どこにも出さない。 */
export async function getLikes(eventId: string, viewerId: string | null): Promise<Likes> {
  const db = getDb();
  const [count, mine] = await Promise.all([
    db.eventLike.count({ where: { eventId } }),
    viewerId === null ? 0 : db.eventLike.count({ where: { eventId, userId: viewerId } }),
  ]);
  return { count, isLiked: mine > 0 };
}

/** 指定した状態にして、件数を返す。「反転」ではないため、何度送っても結果は同じになる。 */
export async function setLike(
  eventId: string,
  userId: string,
  shouldLike: boolean,
): Promise<ActionResult<{ count: number }>> {
  if (!isUuid(eventId)) return { ok: false, code: "NOT_FOUND" };
  const db = getDb();
  const event = await db.event.findUnique({
    where: { id: eventId, canceledAt: null },
    select: { id: true },
  });
  if (!event) return { ok: false, code: "NOT_FOUND" };
  if (shouldLike) {
    await db.eventLike.createMany({ data: { eventId, userId }, skipDuplicates: true });
  } else {
    await db.eventLike.deleteMany({ where: { eventId, userId } });
  }
  return { ok: true, data: { count: await db.eventLike.count({ where: { eventId } }) } };
}
