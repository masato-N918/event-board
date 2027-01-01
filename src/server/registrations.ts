import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { ActionResult, ErrorCode } from "@/lib/action-result";
import { PAGE_SIZE } from "@/lib/pagination";
import { isUuid } from "@/lib/uuid";
import { getDb } from "@/server/db";

/** トランザクション全体を取り消すために投げる。この中だけで使い、呼び出し元には結果として返す。 */
class Rollback extends Error {}

export async function isRegistered(eventId: string, userId: string): Promise<boolean> {
  const row = await getDb().eventRegistration.findUnique({
    where: { eventId_userId: { eventId, userId } },
    select: { userId: true },
  });
  return row !== null;
}

/**
 * 申し込む。定員と締切は更新の条件で、重複は主キーで守る。
 * 取り消しとデッドロックしないよう、必ず events を先に更新する（docs/04_database.md の6章）。
 */
export async function registerForEvent(
  eventId: string,
  userId: string,
  now: Date,
): Promise<ActionResult> {
  if (!isUuid(eventId)) return { ok: false, code: "NOT_FOUND" };
  try {
    await getDb().$transaction(async (tx) => {
      // updateMany を使うと updated_at も変わるため、SQL で書く
      const count = await tx.$executeRaw`
        UPDATE events SET registration_count = registration_count + 1
        WHERE id = ${eventId}::uuid
          AND canceled_at IS NULL
          AND organizer_id <> ${userId}::uuid
          AND registration_deadline > ${now}::timestamptz
          AND registration_count < capacity`;
      if (count !== 1) throw new Rollback();
      await tx.eventRegistration.create({ data: { eventId, userId }, select: { userId: true } });
    });
  } catch (error) {
    if (error instanceof Rollback) {
      return { ok: false, code: await findRegisterError(eventId, userId, now) };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, code: "ALREADY_REGISTERED" };
    }
    throw error;
  }
  return { ok: true, data: undefined };
}

export async function cancelRegistration(
  eventId: string,
  userId: string,
  now: Date,
): Promise<ActionResult> {
  if (!isUuid(eventId)) return { ok: false, code: "NOT_FOUND" };
  try {
    await getDb().$transaction(async (tx) => {
      const updated = await tx.$executeRaw`
        UPDATE events SET registration_count = registration_count - 1
        WHERE id = ${eventId}::uuid
          AND canceled_at IS NULL
          AND starts_at > ${now}::timestamptz
          AND registration_count > 0`;
      if (updated !== 1) throw new Rollback();
      const { count } = await tx.eventRegistration.deleteMany({ where: { eventId, userId } });
      // 連打されても、申込数を2回減らさない
      if (count !== 1) throw new Rollback();
    });
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
    return { ok: false, code: await findCancelError(eventId, userId, now) };
  }
  return { ok: true, data: undefined };
}

/** 理由を調べるための、イベントの今の状態。 */
async function findState(eventId: string, userId: string) {
  const event = await getDb().event.findUnique({
    where: { id: eventId, canceledAt: null },
    select: {
      organizerId: true,
      startsAt: true,
      registrationDeadline: true,
      registrations: { where: { userId }, select: { userId: true } },
    },
  });
  return event && { ...event, hasRegistered: event.registrations.length > 0 };
}

/** 理由が複数あるときの順番は、docs/02_features/F05_registration.md の5章で決めている。 */
async function findRegisterError(eventId: string, userId: string, now: Date): Promise<ErrorCode> {
  const event = await findState(eventId, userId);
  if (!event) return "NOT_FOUND";
  if (event.organizerId === userId) return "OWN_EVENT";
  if (event.hasRegistered) return "ALREADY_REGISTERED";
  if (now >= event.registrationDeadline) return "REGISTRATION_CLOSED";
  // 調べる直前に空きが出ていても、申し込もうとしたときは満員だった
  return "EVENT_FULL";
}

async function findCancelError(eventId: string, userId: string, now: Date): Promise<ErrorCode> {
  const event = await findState(eventId, userId);
  if (!event) return "NOT_FOUND";
  if (event.hasRegistered && now >= event.startsAt) return "EVENT_STARTED";
  return "NOT_REGISTERED";
}

export type AttendeeList = {
  event: { title: string; capacity: number };
  attendees: { userId: string; displayName: string; registeredAt: Date }[];
  total: number;
};

/** 参加者を、申込の早い順に1ページ分返す。主催者だけが見られる。 */
export async function listAttendees(
  eventId: string,
  userId: string,
  page: number,
): Promise<ActionResult<AttendeeList>> {
  if (!isUuid(eventId)) return { ok: false, code: "NOT_FOUND" };
  const db = getDb();
  const event = await db.event.findUnique({
    where: { id: eventId, canceledAt: null },
    select: { organizerId: true, title: true, capacity: true, registrationCount: true },
  });
  if (!event) return { ok: false, code: "NOT_FOUND" };
  if (event.organizerId !== userId) return { ok: false, code: "FORBIDDEN" };

  const rows = await db.eventRegistration.findMany({
    where: { eventId },
    orderBy: [{ createdAt: "asc" }, { userId: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: { userId: true, createdAt: true, user: { select: { displayName: true } } },
  });
  return {
    ok: true,
    data: {
      event: { title: event.title, capacity: event.capacity },
      attendees: rows.map((row) => ({
        userId: row.userId,
        displayName: row.user.displayName,
        registeredAt: row.createdAt,
      })),
      total: event.registrationCount,
    },
  };
}
