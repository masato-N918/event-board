import type { Metadata } from "next";
import { NarrowPage } from "@/components/narrow-page";
import { EventForm } from "@/features/events/event-form";
import { requireUser } from "@/server/current-user";

export const metadata: Metadata = { title: "イベントを投稿" };

export default async function Page() {
  await requireUser("/events/new");
  return (
    <NarrowPage title="イベントを投稿">
      <EventForm />
    </NarrowPage>
  );
}
