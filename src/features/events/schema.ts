import { z } from "zod";
import { parseDateTimeInput } from "@/lib/date-time";
import { EVENT_CATEGORIES } from "@/lib/event-category";
import { normalizeText } from "@/lib/normalize-text";
import { countCharacters } from "@/lib/text-length";

export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 2000;
export const LOCATION_MAX = 100;
export const CAPACITY_MAX = 1000;

const MESSAGES = {
  title: "タイトルは1〜60文字で入力してください",
  description: "説明は1〜2,000文字で入力してください",
  category: "カテゴリを選んでください",
  startsAt: "開始日時は現在より後にしてください",
  endsAt: "終了日時は開始日時より後にしてください",
  location: "場所は1〜100文字で入力してください",
  capacity: "定員は1〜1,000の整数で入力してください",
  registrationDeadline: "申込締切は現在より後で、開始日時以前にしてください",
};

const text = (max: number, error: string) =>
  z
    .string({ error })
    .transform(normalizeText)
    .refine(
      (value) => {
        const length = countCharacters(value);
        // NUL 文字は PostgreSQL に保存できない
        return length >= 1 && length <= max && !value.includes("\0");
      },
      { error },
    );

const dateTime = (error: string) =>
  z.string({ error }).transform((value, context) => {
    const date = parseDateTimeInput(value);
    if (date) return date;
    context.addIssue({ code: "custom", message: error });
    return z.NEVER;
  });

type Options = {
  now: Date;
  /** 編集のときの、いまの締切。変えないなら、過ぎていてもほかの項目を直せる */
  currentDeadline?: Date;
};

export function createEventSchema({ now, currentDeadline }: Options) {
  const fields = z.object({
    title: text(TITLE_MAX, MESSAGES.title),
    description: text(DESCRIPTION_MAX, MESSAGES.description),
    category: z.enum(EVENT_CATEGORIES, { error: MESSAGES.category }),
    startsAt: dateTime(MESSAGES.startsAt).refine((startsAt) => startsAt > now, {
      error: MESSAGES.startsAt,
    }),
    endsAt: dateTime(MESSAGES.endsAt),
    location: text(LOCATION_MAX, MESSAGES.location),
    capacity: z
      .string({ error: MESSAGES.capacity })
      .trim()
      .regex(/^\d{1,4}$/, { error: MESSAGES.capacity, abort: true })
      .transform(Number)
      .refine((capacity) => capacity >= 1 && capacity <= CAPACITY_MAX, {
        error: MESSAGES.capacity,
      }),
    registrationDeadline: dateTime(MESSAGES.registrationDeadline).refine(
      (deadline) => deadline > now || deadline.getTime() === currentDeadline?.getTime(),
      { error: MESSAGES.registrationDeadline },
    ),
  });

  // ほかの項目に誤りがあっても、日時の前後の誤りを同時に知らせる。比べる2つが読めたときだけ調べる
  const canRead =
    (...names: ("startsAt" | "endsAt" | "registrationDeadline")[]) =>
    ({ value, issues }: z.core.ParsePayload) =>
      typeof value === "object" &&
      value !== null &&
      names.every((name) => Reflect.get(value, name) instanceof Date) &&
      !issues.some((issue) => issue.path?.[0] === names[1]);

  return fields
    .refine(({ startsAt, endsAt }) => endsAt > startsAt, {
      path: ["endsAt"],
      error: MESSAGES.endsAt,
      when: canRead("startsAt", "endsAt"),
    })
    .refine(({ startsAt, registrationDeadline }) => registrationDeadline <= startsAt, {
      path: ["registrationDeadline"],
      error: MESSAGES.registrationDeadline,
      when: canRead("startsAt", "registrationDeadline"),
    });
}

export type EventInput = z.infer<ReturnType<typeof createEventSchema>>;
