"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { primaryButton, secondaryButton } from "@/components/button-styles";
import { Notice } from "@/components/notice";
import { SelectField } from "@/components/select-field";
import { SubmitButton } from "@/components/submit-button";
import { TextAreaField, TextField } from "@/components/text-field";
import { useFocusFirstError } from "@/components/use-focus-first-error";
import { createEvent, updateEvent } from "@/features/events/actions";
import { CAPACITY_MESSAGE, getEventErrorMessage } from "@/features/events/messages";
import { CAPACITY_MAX, DESCRIPTION_MAX, LOCATION_MAX, TITLE_MAX } from "@/features/events/schema";
import { EVENT_CATEGORIES, EVENT_CATEGORY_LABELS } from "@/lib/event-category";
import { buildAuthUrl } from "@/lib/safe-next-path";

const FIELD_NAMES = [
  "title",
  "description",
  "category",
  "startsAt",
  "endsAt",
  "location",
  "capacity",
  "registrationDeadline",
] as const;

/** 欄に入れる値。日時は `datetime-local` の形。 */
export type EventFormValues = Record<(typeof FIELD_NAMES)[number], string>;

const EMPTY: EventFormValues = {
  title: "",
  description: "",
  category: "",
  startsAt: "",
  endsAt: "",
  location: "",
  capacity: "",
  registrationDeadline: "",
};

const CATEGORY_OPTIONS = EVENT_CATEGORIES.map((value) => ({
  value,
  label: EVENT_CATEGORY_LABELS[value],
}));

type State = {
  values: EventFormValues;
  errors: Partial<Record<string, string[]>>;
  message: string | null;
};

type Props = {
  /** 編集のときだけ渡す */
  editing?: { id: string; values: EventFormValues; registrationCount: number };
};

/** 投稿（S03）と編集（S04）で共通の入力欄。 */
export function EventForm({ editing }: Props) {
  const router = useRouter();
  const [state, action] = useActionState(submit, {
    values: editing?.values ?? EMPTY,
    errors: {},
    message: null,
  });
  const form = useFocusFirstError(state);

  async function submit(_previous: State, formData: FormData): Promise<State> {
    // 送信後に React が欄を空にするため、入力した内容を覚えておいて入れ直す
    const values = { ...EMPTY };
    for (const name of FIELD_NAMES) values[name] = String(formData.get(name) ?? "");

    const result = editing ? await updateEvent(editing.id, formData) : await createEvent(formData);
    if (result.ok) return { values, errors: {}, message: null };
    switch (result.code) {
      case "VALIDATION_ERROR":
        return { values, errors: result.fieldErrors ?? {}, message: null };
      case "CAPACITY_BELOW_COUNT":
        return { values, errors: { capacity: [CAPACITY_MESSAGE] }, message: null };
      case "UNAUTHENTICATED":
        router.push(buildAuthUrl("/login", window.location.pathname));
        return { values, errors: {}, message: null };
      default:
        return { values, errors: {}, message: getEventErrorMessage(result.code) };
    }
  }

  const field = (name: keyof EventFormValues) => ({
    name,
    defaultValue: state.values[name],
    error: state.errors[name]?.[0],
    required: true,
    showRequired: true,
  });

  return (
    <form
      ref={form}
      action={action}
      noValidate
      className="flex flex-col gap-6 rounded-card border border-line bg-paper p-5"
    >
      {state.message && <Notice kind="error">{state.message}</Notice>}
      <TextField {...field("title")} label="タイトル" maxCharacters={TITLE_MAX} />
      <TextAreaField
        {...field("description")}
        label="説明"
        rows={8}
        maxCharacters={DESCRIPTION_MAX}
      />
      <SelectField
        {...field("category")}
        label="カテゴリ"
        emptyLabel="選んでください"
        options={CATEGORY_OPTIONS}
      />
      <div className="grid gap-6 sm:grid-cols-2 sm:gap-4">
        <TextField {...field("startsAt")} label="開始日時（日本時間）" type="datetime-local" />
        <TextField {...field("endsAt")} label="終了日時（日本時間）" type="datetime-local" />
      </div>
      <TextField
        {...field("location")}
        label="場所"
        hint="オンラインの場合もここに書いてください"
        maxCharacters={LOCATION_MAX}
      />
      <div className="grid gap-6 sm:grid-cols-2 sm:items-end sm:gap-4">
        <TextField
          {...field("capacity")}
          label="定員（人）"
          hint={
            editing && editing.registrationCount > 0
              ? `現在の申込数：${editing.registrationCount}人`
              : undefined
          }
          type="number"
          inputMode="numeric"
          min={1}
          max={CAPACITY_MAX}
        />
        <TextField
          {...field("registrationDeadline")}
          label="申込締切（日本時間）"
          type="datetime-local"
        />
      </div>
      <div className="flex flex-wrap gap-3">
        <SubmitButton className={primaryButton}>{editing ? "保存する" : "投稿する"}</SubmitButton>
        {editing && (
          <Link href={`/events/${editing.id}`} className={secondaryButton}>
            やめる
          </Link>
        )}
      </div>
    </form>
  );
}
