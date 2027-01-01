export type EventStatus = "canceled" | "ended" | "ongoing" | "closed" | "full" | "open";

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  canceled: "開催中止",
  ended: "終了",
  ongoing: "開催中",
  closed: "締切",
  full: "満員",
  open: "受付中",
};

export type EventState = {
  canceledAt?: Date | null;
  startsAt: Date;
  endsAt: Date;
  registrationDeadline: Date;
  registrationCount: number;
  capacity: number;
};

/** 上から順に判定し、最初に当てはまったものを返す（docs/03_screens.md の3章）。 */
export function getEventStatus(event: EventState, now: Date): EventStatus {
  if (event.canceledAt) return "canceled";
  if (now >= event.endsAt) return "ended";
  if (now >= event.startsAt) return "ongoing";
  if (now >= event.registrationDeadline) return "closed";
  if (event.registrationCount >= event.capacity) return "full";
  return "open";
}
