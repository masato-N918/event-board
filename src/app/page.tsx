import type { Metadata } from "next";
import Link from "next/link";
import { primaryButton, secondaryButton } from "@/components/button-styles";
import { EmptyPanel } from "@/components/empty-panel";
import { EventCard } from "@/components/event-card";
import { Pager } from "@/components/pager";
import { SearchForm } from "@/features/events/search-form";
import { buildEventListUrl, parseEventSearch } from "@/features/events/search-params";
import { getEventStatus } from "@/lib/event-status";
import { countPages } from "@/lib/pagination";
import { listEvents } from "@/server/events";

// layout.tsx の template は同じ階層のページには効かないため、サイト名まで書く。
export const metadata: Metadata = { title: { absolute: "イベント一覧 | つどいば" } };

export default async function Page({ searchParams }: PageProps<"/">) {
  const { conditions, page, errors } = parseEventSearch(await searchParams);
  const now = new Date();
  const hasError = Object.keys(errors).length > 0;
  const { events, total } = hasError
    ? { events: [], total: 0 }
    : await listEvents(conditions, page, now);
  const firstPageUrl = buildEventListUrl(conditions, 1);

  return (
    <main className="mx-auto w-[min(100%-2rem,70rem)] space-y-5 py-7">
      <h1 className="text-[clamp(1.5rem,1.2rem+1.4vw,2rem)] leading-snug font-bold">
        これから開催されるイベント
      </h1>
      <SearchForm conditions={conditions} errors={errors} />

      {events.length > 0 ? (
        <>
          <p>
            <strong>{total.toLocaleString("ja-JP")}件</strong>のイベント
          </p>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <li key={event.id} className="min-w-0">
                <EventCard event={event} status={getEventStatus(event, now)} />
              </li>
            ))}
          </ul>
          <Pager
            page={page}
            totalPages={countPages(total)}
            buildUrl={(number) => buildEventListUrl(conditions, number)}
          />
        </>
      ) : total > 0 ? (
        <EmptyPanel message="このページにはイベントがありません">
          <Link href={firstPageUrl} className={secondaryButton}>
            1ページ目へ
          </Link>
        </EmptyPanel>
      ) : firstPageUrl !== "/" ? (
        <EmptyPanel message="条件に合うイベントが見つかりませんでした">
          <Link href="/" className={secondaryButton}>
            条件を消す
          </Link>
        </EmptyPanel>
      ) : (
        <EmptyPanel message="これから開催されるイベントはまだありません">
          <Link href="/events/new" className={primaryButton}>
            イベントを投稿
          </Link>
        </EmptyPanel>
      )}
    </main>
  );
}
