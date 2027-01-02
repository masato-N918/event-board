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
import { IMAGE_MAX_BYTES } from "@/features/events/image";
import { ImageField } from "@/features/events/image-field";
import { CAPACITY_MESSAGE, getEventErrorMessage, IMAGE_MESSAGES } from "@/features/events/messages";
import { CAPACITY_MAX, DESCRIPTION_MAX, LOCATION_MAX, TITLE_MAX } from "@/features/events/schema";
import { EVENT_CATEGORIES, EVENT_CATEGORY_LABELS, type EventCategory } from "@/lib/event-category";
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
  /** 選んだ画像が送信で消えたため、選び直しが必要か */
  hasLostImage: boolean;
  imageAction: string;
};

type Props = {
  /** 編集のときだけ渡す */
  editing?: {
    id: string;
    values: EventFormValues;
    registrationCount: number;
    image: { title: string; category: EventCategory; imageUrl: string | null };
  };
};

/** 投稿（S03）と編集（S04）で共通の入力欄。 */
export function EventForm({ editing }: Props) {
  const router = useRouter();
  const [state, action] = useActionState(submit, {
    values: editing?.values ?? EMPTY,
    errors: {},
    message: null,
    hasLostImage: false,
    imageAction: "keep",
  });
  const form = useFocusFirstError(state);

  async function submit(_previous: State, formData: FormData): Promise<State> {
    // 送信後に React が欄を空にするため、入力した内容を覚えておいて入れ直す
    const values = { ...EMPTY };
    for (const name of FIELD_NAMES) values[name] = String(formData.get(name) ?? "");

    const file = formData.get("image");
    const imageAction = String(formData.get("imageAction") ?? "replace");
    // 選んだあとで「そのまま」や「外す」に変えたときは、送っても使われない
    const hasFile = imageAction === "replace" && file instanceof File && file.size > 0;
    if (!hasFile) formData.delete("image");
    const failed = { values, errors: {}, message: null, hasLostImage: hasFile, imageAction };
    // 6MB を超える送信は、Server Action に届く前に拒否されるため、先に確かめる
    if (hasFile && file.size > IMAGE_MAX_BYTES) {
      return { ...failed, errors: { image: [IMAGE_MESSAGES.IMAGE_TOO_LARGE] } };
    }

    const result = editing ? await updateEvent(editing.id, formData) : await createEvent(formData);
    if (result.ok) return failed;
    switch (result.code) {
      case "VALIDATION_ERROR":
        return { ...failed, errors: result.fieldErrors ?? {} };
      case "CAPACITY_BELOW_COUNT":
        return { ...failed, errors: { capacity: [CAPACITY_MESSAGE] } };
      case "IMAGE_REQUIRED":
      case "IMAGE_TOO_LARGE":
      case "IMAGE_INVALID":
      case "IMAGE_UPLOAD_FAILED":
        return { ...failed, errors: { image: [IMAGE_MESSAGES[result.code]] } };
      case "UNAUTHENTICATED":
        router.push(buildAuthUrl("/login", window.location.pathname));
        return failed;
      default:
        return { ...failed, message: getEventErrorMessage(result.code) };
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
      <ImageField
        current={editing?.image}
        action={state.imageAction}
        error={state.errors.image?.[0]}
        hasLostImage={state.hasLostImage}
      />
      {/* 長いフォームの先頭に出すと、狭い画面では気づけない */}
      {state.message && <Notice kind="error">{state.message}</Notice>}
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
