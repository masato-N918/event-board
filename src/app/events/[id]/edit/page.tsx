import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { secondaryButton } from "@/components/button-styles";
import { NarrowPage } from "@/components/narrow-page";
import { EventForm } from "@/features/events/event-form";
import { toDateTimeInput } from "@/lib/date-time";
import { requireUser } from "@/server/current-user";
import { getEditableEvent } from "@/server/events";

export const metadata: Metadata = { title: "イベントを編集" };

export default async function Page({ params }: PageProps<"/events/[id]/edit">) {
  const { id } = await params;
  const user = await requireUser(`/events/${id}/edit`);
  const result = await getEditableEvent(id, user.id, new Date());

  if (!result.ok && result.code === "EVENT_STARTED") {
    return (
      <NarrowPage title="イベントを編集">
        <p>開始後のイベントは編集できません</p>
        <Link href={`/events/${id}`} className={secondaryButton}>
          イベントの詳細へ
        </Link>
      </NarrowPage>
    );
  }
  // 主催者でない人には、編集画面があることも知らせない
  if (!result.ok) notFound();

  const event = result.data;
  return (
    <NarrowPage title="イベントを編集">
      <EventForm
        editing={{
          id: event.id,
          registrationCount: event.registrationCount,
          image: { title: event.title, category: event.category, imageUrl: event.imageUrl },
          values: {
            title: event.title,
            description: event.description,
            category: event.category,
            startsAt: toDateTimeInput(event.startsAt),
            endsAt: toDateTimeInput(event.endsAt),
            location: event.location,
            capacity: String(event.capacity),
            registrationDeadline: toDateTimeInput(event.registrationDeadline),
          },
        }}
      />
    </NarrowPage>
  );
}
