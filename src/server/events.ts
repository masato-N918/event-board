import "server-only";
import type { EventInput } from "@/features/events/schema";
import type { EventConditions } from "@/features/events/search-params";
import type { Prisma } from "@/generated/prisma/client";
import type { ActionResult } from "@/lib/action-result";
import type { EventCategory } from "@/lib/event-category";
import { PAGE_SIZE } from "@/lib/pagination";
import { isUuid } from "@/lib/uuid";
import { getDb } from "@/server/db";
import { deleteImage, type ImageChange, saveImage } from "@/server/event-image";
import { getImageStorage } from "@/server/image-storage";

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
  /** 画像を表示する URL。S3 では10分で切れるため、保存しない */
  imageUrl: string | null;
  organizer: { id: string; displayName: string };
};

/** カードに出す項目。長い説明は読まない。 */
export type EventSummary = Omit<EventDetail, "description" | "organizer">;

export const eventSummarySelect = {
  id: true,
  title: true,
  category: true,
  startsAt: true,
  endsAt: true,
  location: true,
  capacity: true,
  registrationCount: true,
  registrationDeadline: true,
  imageKey: true,
} satisfies Prisma.EventSelect;

/** 保存名を、表示する URL に置き換える。SQL も通信も行わないため、件数分呼んでもよい。 */
export async function withImageUrl<T extends { imageKey: string | null }>({
  imageKey,
  ...event
}: T): Promise<Omit<T, "imageKey"> & { imageUrl: string | null }> {
  return {
    ...event,
    imageUrl: imageKey === null ? null : await getImageStorage().getUrl(imageKey),
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;
const startOfDay = (date: string) => new Date(`${date}T00:00:00+09:00`);

/** LIKE で特別な意味を持つ文字を、普通の文字として探せるようにする。Prisma は打ち消さない。 */
const escapeLike = (text: string) => text.replace(/[\\%_]/g, "\\$&");

/** これから始まるイベントを、開始日時の近い順に1ページ分と、条件に合う全件数を返す。 */
export async function listEvents(
  { q, category, from, to, available }: EventConditions,
  page: number,
  now: Date,
): Promise<{ events: EventSummary[]; total: number }> {
  const db = getDb();
  const filters: Prisma.EventWhereInput[] = [{ startsAt: { gt: now } }];
  if (q) {
    const contains = { contains: escapeLike(q), mode: "insensitive" } as const;
    filters.push({ OR: [{ title: contains }, { description: contains }, { location: contains }] });
  }
  if (category) filters.push({ category });
  if (from) filters.push({ startsAt: { gte: startOfDay(from) } });
  if (to) filters.push({ startsAt: { lt: new Date(startOfDay(to).getTime() + DAY_MS) } });
  if (available) {
    filters.push({
      registrationDeadline: { gt: now },
      registrationCount: { lt: db.event.fields.capacity },
    });
  }
  const where = { canceledAt: null, AND: filters };

  const [events, total] = await Promise.all([
    db.event.findMany({
      where,
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: eventSummarySelect,
    }),
    db.event.count({ where }),
  ]);
  return { events: await Promise.all(events.map(withImageUrl)), total };
}

/** 入力は `createEventSchema` で検査したものを渡す。 */
export async function createEvent(
  userId: string,
  input: EventInput,
  image: ImageChange = { kind: "keep" },
): Promise<ActionResult<{ id: string }>> {
  return withNewImage(image, async (imageData) => {
    const event = await getDb().event.create({
      data: { ...input, ...imageData, organizerId: userId },
      select: { id: true },
    });
    return { ok: true, data: event };
  });
}

/**
 * 新しい画像を保存してから `update` を実行し、失敗したら保存した画像を消す。
 * この順番なら、「画像がないのに DB が指している」状態にならない。
 */
async function withNewImage<T>(
  image: ImageChange,
  update: (data: { imageKey?: string | null }) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  if (image.kind === "keep") return update({});
  if (image.kind === "remove") return update({ imageKey: null });

  const saved = await saveImage(image.file);
  if (!saved.ok) return saved;
  let isUpdated = false;
  try {
    const result = await update({ imageKey: saved.data });
    isUpdated = result.ok;
    return result;
  } finally {
    if (!isUpdated) await deleteImage(saved.data);
  }
}

/**
 * 条件に合うイベントを更新し、更新できたかどうかと、更新する前の画像を返す。
 * 行を押さえてから読むのは、同時に差し替えられたときに、消し忘れる画像が出ないようにするため。
 */
async function updateAndGetOldImage(
  where: Prisma.EventWhereInput & { id: string },
  data: Prisma.EventUpdateManyMutationInput,
): Promise<{ isUpdated: boolean; oldKey: string | null }> {
  return getDb().$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ image_key: string | null }[]>`
      SELECT image_key FROM events WHERE id = ${where.id}::uuid FOR NO KEY UPDATE`;
    const { count } = await tx.event.updateMany({ where, data });
    return { isUpdated: count === 1, oldKey: rows[0]?.image_key ?? null };
  });
}

/** 削除されたイベントは、ないものとして `null` を返す。 */
export async function getEvent(id: string): Promise<EventDetail | null> {
  if (!isUuid(id)) return null;
  const event = await getDb().event.findUnique({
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
      imageKey: true,
      organizer: { select: { id: true, displayName: true } },
    },
  });
  return event && withImageUrl(event);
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
  image: ImageChange = { kind: "keep" },
): Promise<ActionResult> {
  if (!isUuid(id)) return { ok: false, code: "NOT_FOUND" };
  return withNewImage(image, async (imageData) => {
    const { isUpdated, oldKey } = await updateAndGetOldImage(
      { ...editableBy(id, userId, now), registrationCount: { lte: input.capacity } },
      { ...input, ...imageData },
    );
    if (isUpdated) {
      if (image.kind !== "keep" && oldKey) await deleteImage(oldKey);
      return { ok: true, data: undefined };
    }

    const current = await getEditableEvent(id, userId, now);
    // 主催者・開始前・未削除のどれにも問題がなければ、残る条件は定員だけ
    return current.ok ? { ok: false, code: "CAPACITY_BELOW_COUNT" } : current;
  });
}

/** 行は残し、画像を消して、削除した日時を入れる。申込済みの人のマイページに「開催中止」と出すため。 */
export async function cancelEvent(id: string, userId: string, now: Date): Promise<ActionResult> {
  if (!isUuid(id)) return { ok: false, code: "NOT_FOUND" };
  const { isUpdated, oldKey } = await updateAndGetOldImage(editableBy(id, userId, now), {
    canceledAt: now,
    imageKey: null,
  });
  if (isUpdated) {
    if (oldKey) await deleteImage(oldKey);
    return { ok: true, data: undefined };
  }

  const current = await getEditableEvent(id, userId, now);
  // 開始や削除の状態は元に戻らないため、ここで「できる」になることはない
  if (current.ok) throw new Error("イベントを削除できませんでした");
  return current;
}
