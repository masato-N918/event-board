import { type EventState, getEventStatus } from "@/lib/event-status";

/** 主催者でない人に見せる、申込の欄の種類。 */
export type RegistrationView =
  | "registered"
  /** 締切後。取り消すと、申し込み直せない */
  | "registered-closed"
  | "registered-started"
  | "closed"
  | "full"
  | "login"
  | "open";

/** 上から順に判定し、最初に当てはまったものを返す（docs/03_screens.md の S02）。 */
export function getRegistrationView(
  event: EventState,
  viewer: { isLoggedIn: boolean; isRegistered: boolean },
  now: Date,
): RegistrationView {
  if (viewer.isRegistered) {
    if (now >= event.startsAt) return "registered-started";
    return now >= event.registrationDeadline ? "registered-closed" : "registered";
  }
  const status = getEventStatus(event, now);
  if (status === "full") return "full";
  if (status !== "open") return "closed";
  return viewer.isLoggedIn ? "open" : "login";
}
