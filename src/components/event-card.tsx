import Link from "next/link";
import type { ReactNode } from "react";
import { CategoryTag, StatusBadge } from "@/components/event-badges";
import { EventImage } from "@/components/event-image";
import { formatDateTime } from "@/lib/date-time";
import type { EventCategory } from "@/lib/event-category";
import type { EventStatus } from "@/lib/event-status";

type Props = {
  event: {
    id: string;
    title: string;
    category: EventCategory;
    startsAt: Date;
    location: string;
    registrationCount: number;
    capacity: number;
    imageUrl: string | null;
  };
  status: EventStatus;
  /** カードの下に置く操作。 */
  children?: ReactNode;
};

export function EventCard({ event, status, children }: Props) {
  // 開催中止のイベントには、開ける詳細がない
  const hasLink = status !== "canceled";
  return (
    <article
      className={`relative flex h-full flex-col overflow-hidden rounded-card border border-line bg-paper ${hasLink ? "hover:border-primary hover:shadow-[0_4px_14px_rgb(94_60_20/14%)]" : ""}`}
    >
      <EventImage event={event} />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="flex flex-wrap items-center gap-3">
          <StatusBadge status={status} />
          <CategoryTag category={event.category} />
        </p>
        <h2 className="text-[1.05rem] leading-normal font-bold">
          {/* カード全体を押せるように広げる。リンクは1つだけなので、読み上げは重複しない */}
          {hasLink ? (
            <Link
              href={`/events/${event.id}`}
              className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-focus"
            >
              {event.title}
            </Link>
          ) : (
            event.title
          )}
        </h2>
        <p className="text-[0.9rem]">
          {formatDateTime(event.startsAt)}
          <br />
          <span className="text-ink-soft">{event.location}</span>
        </p>
        <p className="mt-auto text-[0.9rem]">
          申込 <strong className="text-lg">{event.registrationCount}</strong> / {event.capacity}人
        </p>
        {children}
      </div>
    </article>
  );
}
