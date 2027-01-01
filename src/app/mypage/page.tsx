import type { Metadata } from "next";
import Link from "next/link";
import { primaryButton, secondaryButton } from "@/components/button-styles";
import { EmptyPanel } from "@/components/empty-panel";
import { EventCard } from "@/components/event-card";
import { FlashNotice } from "@/components/flash-notice";
import { Pager } from "@/components/pager";
import { RemoveFavoriteButton } from "@/features/mypage/remove-favorite-button";
import {
  buildMyPageUrl,
  MY_PAGE_PERIODS,
  MY_PAGE_TABS,
  type MyPagePeriod,
  type MyPageTab,
  parseMyPageSearch,
} from "@/features/mypage/search-params";
import { getEventStatus } from "@/lib/event-status";
import { getNotice } from "@/lib/notices";
import { countPages } from "@/lib/pagination";
import { requireUser } from "@/server/current-user";
import { listMyEvents } from "@/server/my-events";

export const metadata: Metadata = { title: "マイページ" };

const TABS: Record<MyPageTab, { label: string; empty: string }> = {
  hosted: { label: "主催", empty: "主催しているイベントはありません" },
  registered: { label: "申込済み", empty: "申し込んだイベントはありません" },
  favorites: { label: "お気に入り", empty: "お気に入りのイベントはありません" },
};
const PERIODS: Record<MyPagePeriod, string> = { upcoming: "これから・開催中", ended: "終了" };

export default async function Page({ searchParams }: PageProps<"/mypage">) {
  const params = await searchParams;
  const search = parseMyPageSearch(params);
  const { tab, period, page } = search;
  const listUrl = buildMyPageUrl(search);
  const user = await requireUser(listUrl);
  const now = new Date();
  const { events, total } = await listMyEvents(user.id, search, now);
  const notice = getNotice(params.notice);

  return (
    <main className="mx-auto w-[min(100%-2rem,70rem)] space-y-5 py-7">
      {notice && <FlashNotice message={notice} />}
      <h1 className="text-[clamp(1.5rem,1.2rem+1.4vw,2rem)] leading-snug font-bold">マイページ</h1>
      <nav aria-label="イベントの種類" className="flex border-b-2 border-line">
        {MY_PAGE_TABS.map((value) => (
          <Link
            key={value}
            href={buildMyPageUrl({ tab: value, period: "upcoming", page: 1 })}
            aria-current={value === tab ? "page" : undefined}
            className="-mb-0.5 inline-flex min-h-12 items-center border-b-4 border-transparent px-4 font-bold text-ink-soft aria-[current=page]:border-primary aria-[current=page]:text-ink"
          >
            {TABS[value].label}
          </Link>
        ))}
      </nav>
      <nav aria-label="時期" className="flex flex-wrap gap-3">
        {MY_PAGE_PERIODS.map((value) => (
          <Link
            key={value}
            href={buildMyPageUrl({ tab, period: value, page: 1 })}
            aria-current={value === period ? "page" : undefined}
            className={`${secondaryButton} aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-white`}
          >
            {PERIODS[value]}
          </Link>
        ))}
      </nav>

      {events.length > 0 ? (
        <>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <li key={event.id} className="min-w-0">
                <EventCard event={event} status={getEventStatus(event, now)}>
                  {tab === "favorites" && event.canceledAt && (
                    <RemoveFavoriteButton
                      event={{ id: event.id, title: event.title }}
                      listUrl={listUrl}
                    />
                  )}
                </EventCard>
              </li>
            ))}
          </ul>
          <Pager
            page={page}
            totalPages={countPages(total)}
            buildUrl={(number) => buildMyPageUrl({ tab, period, page: number })}
          />
        </>
      ) : total > 0 ? (
        <EmptyPanel message="このページにはイベントがありません">
          <Link href={buildMyPageUrl({ tab, period, page: 1 })} className={secondaryButton}>
            1ページ目へ
          </Link>
        </EmptyPanel>
      ) : (
        <EmptyPanel message={period === "ended" ? "終了したイベントはありません" : TABS[tab].empty}>
          {tab === "hosted" ? (
            <Link href="/events/new" className={primaryButton}>
              イベントを投稿
            </Link>
          ) : (
            <Link href="/" className={primaryButton}>
              イベントを探す
            </Link>
          )}
        </EmptyPanel>
      )}
    </main>
  );
}
