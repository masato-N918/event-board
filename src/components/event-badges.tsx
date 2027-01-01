import { EVENT_CATEGORY_LABELS, type EventCategory } from "@/lib/event-category";
import { EVENT_STATUS_LABELS, type EventStatus } from "@/lib/event-status";

const badge = "inline-block rounded-full px-3 py-0.5 text-[0.8125rem] font-bold";

const STATUS_STYLES: Record<EventStatus, string> = {
  canceled: "bg-white text-danger ring-2 ring-danger ring-inset",
  ended: "bg-[#5c534e] text-white",
  ongoing: "bg-study text-white",
  closed: "bg-[#5c534e] text-white",
  full: "bg-danger text-white",
  open: "bg-ok text-white",
};

export const CATEGORY_STYLES: Record<EventCategory, string> = {
  study: "bg-study-bg text-study",
  social: "bg-social-bg text-social",
  sports: "bg-sports-bg text-sports",
  arts: "bg-arts-bg text-arts",
  community: "bg-community-bg text-community",
  other: "bg-other-bg text-other",
};

export function StatusBadge({ status }: { status: EventStatus }) {
  return <span className={`${badge} ${STATUS_STYLES[status]}`}>{EVENT_STATUS_LABELS[status]}</span>;
}

export function CategoryTag({ category }: { category: EventCategory }) {
  return (
    <span className={`${badge} ${CATEGORY_STYLES[category]}`}>
      {EVENT_CATEGORY_LABELS[category]}
    </span>
  );
}
