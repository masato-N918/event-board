import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { secondaryButton } from "@/components/button-styles";
import { CategoryArt } from "@/components/category-art";
import { CategoryTag, StatusBadge } from "@/components/event-badges";
import { FlashNotice } from "@/components/flash-notice";
import { DeleteEventButton } from "@/features/events/delete-event-button";
import { CommentSection } from "@/features/comments/comment-section";
import { FavoriteButton } from "@/features/favorites/favorite-button";
import { LikeButton } from "@/features/likes/like-button";
import { RegistrationPanel } from "@/features/registrations/registration-panel";
import { formatDateTime, formatPeriod } from "@/lib/date-time";
import { getEventStatus } from "@/lib/event-status";
import { getNotice } from "@/lib/notices";
import { getRegistrationView } from "@/lib/registration-view";
import { parsePage } from "@/lib/pagination";
import { listComments } from "@/server/comments";
import { getCurrentUser } from "@/server/current-user";
import { getEvent } from "@/server/events";
import { isFavorite } from "@/server/favorites";
import { getLikes } from "@/server/likes";
import { isRegistered } from "@/server/registrations";

// タイトルと本文の両方で使うため、1回の表示で1度だけ取得する
const loadEvent = cache(getEvent);

const panel = "rounded-card border border-line bg-paper";

export async function generateMetadata({ params }: PageProps<"/events/[id]">): Promise<Metadata> {
  const event = await loadEvent((await params).id);
  return { title: event?.title ?? "ページが見つかりません" };
}

export default async function Page({ params, searchParams }: PageProps<"/events/[id]">) {
  const event = await loadEvent((await params).id);
  if (!event) notFound();

  const user = await getCurrentUser();
  const query = await searchParams;
  const commentsPage = parsePage(query.commentsPage);
  const [hasRegistered, hasFavorited, likes, comments] = await Promise.all([
    user !== null && isRegistered(event.id, user.id),
    user !== null && isFavorite(event.id, user.id),
    getLikes(event.id, user?.id ?? null),
    listComments(event.id, user?.id ?? null, commentsPage),
  ]);
  const now = new Date();
  const notice = getNotice(query.notice);
  const isOrganizer = user?.id === event.organizer.id;
  const canEdit = isOrganizer && now < event.startsAt;

  return (
    <main className="mx-auto w-[min(100%-2rem,70rem)] space-y-5 py-7">
      {notice && <FlashNotice message={notice} />}
      {/* 狭い画面では、概要 → 開催の情報 → 申込 → 説明 → コメント の順に並べる */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_auto_1fr]">
        <section className={`${panel} overflow-hidden`}>
          <CategoryArt category={event.category} />
          <div className="space-y-3 p-5">
            <p className="flex flex-wrap items-center gap-3">
              <StatusBadge status={getEventStatus(event, now)} />
              <CategoryTag category={event.category} />
            </p>
            <h1 className="text-[clamp(1.5rem,1.2rem+1.4vw,2rem)] leading-snug font-bold">
              {event.title}
            </h1>
            <p>主催：{event.organizer.displayName}</p>
            <div className="flex flex-wrap gap-3">
              <FavoriteButton
                eventId={event.id}
                isFavorite={hasFavorited}
                isLoggedIn={user !== null}
              />
              <LikeButton
                eventId={event.id}
                isLiked={likes.isLiked}
                count={likes.count}
                isLoggedIn={user !== null}
              />
            </div>
          </div>
        </section>

        <div className="space-y-5 lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <section className={`${panel} space-y-4 p-5`}>
            <h2 className="text-xl font-bold">開催の情報</h2>
            <dl className="space-y-3 [&_dd]:font-bold [&_dt]:text-sm [&_dt]:text-ink-soft">
              <div>
                <dt>日時</dt>
                <dd>{formatPeriod(event.startsAt, event.endsAt)}</dd>
              </div>
              <div>
                <dt>場所</dt>
                <dd>{event.location}</dd>
              </div>
              <div>
                <dt>申込締切</dt>
                <dd>{formatDateTime(event.registrationDeadline)}</dd>
              </div>
              <div>
                <dt>申込数 / 定員</dt>
                <dd>
                  <span className="text-lg">{event.registrationCount}</span> / {event.capacity}人
                </dd>
              </div>
            </dl>
          </section>

          {isOrganizer ? (
            <section aria-label="主催者の操作" className={`${panel} flex flex-col gap-3 p-5`}>
              <p className="font-bold">あなたが主催するイベントです</p>
              <Link href={`/events/${event.id}/attendees`} className={`${secondaryButton} w-full`}>
                参加者を見る
              </Link>
              {canEdit && (
                <>
                  <Link href={`/events/${event.id}/edit`} className={`${secondaryButton} w-full`}>
                    編集
                  </Link>
                  <DeleteEventButton eventId={event.id} />
                </>
              )}
            </section>
          ) : (
            <section aria-label="申込" className={`${panel} flex flex-col gap-3 p-5`}>
              <RegistrationPanel
                eventId={event.id}
                view={getRegistrationView(
                  event,
                  { isLoggedIn: user !== null, isRegistered: hasRegistered },
                  now,
                )}
              />
            </section>
          )}
        </div>

        <section className={`${panel} space-y-4 p-5`}>
          <h2 className="text-xl font-bold">説明</h2>
          <p className="whitespace-pre-wrap">{event.description}</p>
        </section>

        <section id="comments" className={`${panel} space-y-4 p-5`}>
          <CommentSection eventId={event.id} page={commentsPage} {...comments} />
        </section>
      </div>
    </main>
  );
}
