import "server-only";
import type { ActionResult } from "@/lib/action-result";
import { PAGE_SIZE } from "@/lib/pagination";
import { isUuid } from "@/lib/uuid";
import { getDb } from "@/server/db";

export type CommentItem = {
  id: string;
  body: string;
  createdAt: Date;
  authorName: string;
  /** そのイベントの主催者が書いたものか */
  isOrganizer: boolean;
  isMine: boolean;
};

/** `comments` が `null` なら未ログイン。 */
export type CommentList = { total: number; comments: CommentItem[] | null };

/** コメントを新しい順に1ページ分返す。未ログインの人には件数だけを返し、本文や名前は読みもしない。 */
export async function listComments(
  eventId: string,
  viewerId: string | null,
  page: number,
): Promise<CommentList> {
  const db = getDb();
  const where = { eventId, event: { canceledAt: null } };
  if (viewerId === null) return { total: await db.comment.count({ where }), comments: null };

  const [rows, total] = await Promise.all([
    db.comment.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        body: true,
        createdAt: true,
        userId: true,
        user: { select: { displayName: true } },
        event: { select: { organizerId: true } },
      },
    }),
    db.comment.count({ where }),
  ]);
  return {
    total,
    comments: rows.map((row) => ({
      id: row.id,
      body: row.body,
      createdAt: row.createdAt,
      authorName: row.user.displayName,
      isOrganizer: row.userId === row.event.organizerId,
      isMine: row.userId === viewerId,
    })),
  };
}

/** 本文は `commentSchema` で検査したものを渡す。 */
export async function createComment(
  eventId: string,
  userId: string,
  body: string,
): Promise<ActionResult> {
  if (!isUuid(eventId)) return { ok: false, code: "NOT_FOUND" };
  const db = getDb();
  const event = await db.event.findUnique({
    where: { id: eventId, canceledAt: null },
    select: { id: true },
  });
  if (!event) return { ok: false, code: "NOT_FOUND" };
  await db.comment.create({ data: { eventId, userId, body }, select: { id: true } });
  return { ok: true, data: undefined };
}

/** 書いた本人だけが消せる。消したコメントのイベントの ID を返す。 */
export async function deleteComment(
  commentId: string,
  userId: string,
): Promise<ActionResult<{ eventId: string }>> {
  if (!isUuid(commentId)) return { ok: false, code: "NOT_FOUND" };
  const db = getDb();
  const comment = await db.comment.findUnique({
    where: { id: commentId, event: { canceledAt: null } },
    select: { userId: true, eventId: true },
  });
  if (!comment) return { ok: false, code: "NOT_FOUND" };
  if (comment.userId !== userId) return { ok: false, code: "FORBIDDEN" };
  // 同時に2回送られると、確認のあとで先に消されていることがある
  const { count } = await db.comment.deleteMany({
    where: { id: commentId, userId, event: { canceledAt: null } },
  });
  if (count !== 1) return { ok: false, code: "NOT_FOUND" };
  return { ok: true, data: { eventId: comment.eventId } };
}
