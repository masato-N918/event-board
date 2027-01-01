import type { ReactNode } from "react";
import { CATEGORY_STYLES } from "@/components/event-badges";
import type { EventCategory } from "@/lib/event-category";

const DRAWINGS: Record<EventCategory, ReactNode> = {
  study: (
    <>
      <path d="M80 32q-14-8-32-6v52q18-2 32 6q14-8 32-6V26q-18-2-32 6Z" fill="#fff" />
      <path d="M80 32v52M58 40l12 2M58 52l12 2M90 42l12-2M90 54l12-2" />
    </>
  ),
  social: (
    <>
      <path d="M42 28h46v30H64L52 70V58H42Z" fill="#fff" />
      <path d="M96 42h22v28h-8v10L98 70H76v-4" />
      <path d="M54 43h.1M65 43h.1M76 43h.1" strokeWidth="6" />
    </>
  ),
  sports: (
    <>
      <circle cx="80" cy="54" r="29" fill="#fff" />
      <path d="M80 25v58M51 54h58M60 33q12 21 0 42M100 33q-12 21 0 42" />
    </>
  ),
  arts: (
    <>
      <path d="M66 72V32l36-8v40" />
      <circle cx="57" cy="72" r="9" fill="#fff" />
      <circle cx="93" cy="64" r="9" fill="#fff" />
      <path d="M66 43l36-8" />
    </>
  ),
  community: (
    <>
      <path d="M46 52l34-26 34 26v32H46Z" fill="#fff" />
      <path d="M80 76C58 62 68 48 80 58c12-10 22 4 0 18Z" />
    </>
  ),
  other: (
    <>
      <path d="M80 22l9 20 22 2-16 15 5 22-20-12-20 12 5-22-16-15 22-2Z" fill="#fff" />
    </>
  ),
};

/** 画像がないイベントに出す絵柄。飾りなので読み上げない。 */
export function CategoryArt({ category }: { category: EventCategory }) {
  return (
    <div className={`aspect-video overflow-hidden ${CATEGORY_STYLES[category]}`}>
      <svg
        viewBox="0 0 160 108"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="block size-full"
      >
        <g fill="currentColor" opacity=".13">
          <circle cx="14" cy="92" r="34" />
          <circle cx="150" cy="12" r="28" />
        </g>
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {DRAWINGS[category]}
        </g>
      </svg>
    </div>
  );
}
