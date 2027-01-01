import "server-only";
import type { MyPageSearch, MyPageTab } from "@/features/mypage/search-params";
import type { Prisma } from "@/generated/prisma/client";
import { PAGE_SIZE } from "@/lib/pagination";
import { getDb } from "@/server/db";
import { type EventSummary, eventSummarySelect, withImageUrl } from "@/server/events";

export type MyEvent = EventSummary & { canceledAt: Date | null };

/** 開催中止のイベントは、申込済みとお気に入りにだけ含める。主催者は自分で削除したため。 */
const filterByTab = (tab: MyPageTab, userId: string): Prisma.EventWhereInput =>
  ({
    hosted: { organizerId: userId, canceledAt: null },
    registered: { registrations: { some: { userId } } },
    favorites: { favorites: { some: { userId } } },
  })[tab];

/** 自分に関係するイベントを、1ページ分と全件数で返す。`userId` には必ずログイン中の人を渡す。 */
export async function listMyEvents(
  userId: string,
  { tab, period, page }: MyPageSearch,
  now: Date,
): Promise<{ events: MyEvent[]; total: number }> {
  const db = getDb();
  const isUpcoming = period === "upcoming";
  const where = {
    ...filterByTab(tab, userId),
    endsAt: isUpcoming ? { gt: now } : { lte: now },
  };
  const order = isUpcoming ? "asc" : "desc";
  const [events, total] = await Promise.all([
    db.event.findMany({
      where,
      orderBy: [{ startsAt: order }, { id: order }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { ...eventSummarySelect, canceledAt: true },
    }),
    db.event.count({ where }),
  ]);
  return { events: await Promise.all(events.map(withImageUrl)), total };
}
