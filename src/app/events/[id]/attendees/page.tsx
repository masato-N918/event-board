import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { secondaryButton, textLink } from "@/components/button-styles";
import { NarrowPage } from "@/components/narrow-page";
import { Pager } from "@/components/pager";
import { formatDateTime } from "@/lib/date-time";
import { countPages, parsePage } from "@/lib/pagination";
import { requireUser } from "@/server/current-user";
import { listAttendees } from "@/server/registrations";

export const metadata: Metadata = { title: "参加者一覧" };

export default async function Page({ params, searchParams }: PageProps<"/events/[id]/attendees">) {
  const { id } = await params;
  const page = parsePage((await searchParams).page);
  const buildUrl = (number: number) =>
    `/events/${id}/attendees${number > 1 ? `?page=${number}` : ""}`;
  const user = await requireUser(buildUrl(page));
  const result = await listAttendees(id, user.id, page);
  // 主催者でない人には、参加者の一覧があることも知らせない
  if (!result.ok) notFound();

  const { event, attendees, total } = result.data;
  return (
    <NarrowPage title="参加者一覧">
      <Link href={`/events/${id}`} className={textLink}>
        イベントの詳細に戻る
      </Link>
      <section className="space-y-4 rounded-card border border-line bg-paper p-5">
        <h2 className="text-xl font-bold">{event.title}</h2>
        <p>
          申込数 / 定員：<strong className="text-lg">{total}</strong> / {event.capacity}人
        </p>
        {attendees.length > 0 ? (
          <>
            <table className="w-full text-left [&_td]:px-2 [&_td]:py-3 [&_th]:px-2 [&_th]:py-3 [&_tr]:border-b [&_tr]:border-line">
              <thead className="text-sm text-ink-soft">
                <tr>
                  <th scope="col">表示名</th>
                  <th scope="col">申込日時</th>
                </tr>
              </thead>
              <tbody>
                {attendees.map((attendee) => (
                  <tr key={attendee.userId}>
                    <td>{attendee.displayName}</td>
                    <td>{formatDateTime(attendee.registeredAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager page={page} totalPages={countPages(total)} buildUrl={buildUrl} />
          </>
        ) : total > 0 ? (
          <>
            <p>このページには参加者がいません</p>
            <Link href={buildUrl(1)} className={secondaryButton}>
              1ページ目へ
            </Link>
          </>
        ) : (
          <p className="text-ink-soft">まだ申込はありません</p>
        )}
      </section>
    </NarrowPage>
  );
}
