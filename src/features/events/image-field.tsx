import { EventImage } from "@/components/event-image";
import { Field } from "@/components/field";
import { IMAGE_ACCEPT } from "@/features/events/image";
import type { EventCategory } from "@/lib/event-category";

const ACTIONS = [
  ["keep", "そのまま"],
  ["replace", "差し替える"],
  ["remove", "外す"],
] as const;

type Props = {
  /** 編集中のイベント。画像がなければ、投稿のときと同じ欄を出す */
  current?: { title: string; category: EventCategory; imageUrl: string | null };
  /** 前に送信したときに選んでいた画像の扱い */
  action: string;
  error?: string;
  hasLostImage: boolean;
};

export function ImageField({ current, action, error, hasLostImage }: Props) {
  const hasImage = Boolean(current?.imageUrl);

  const input = (
    <Field
      name="image"
      label={hasImage ? "新しい画像" : "画像（任意）"}
      hint="JPEG・PNG・WebP、5MBまで"
      error={error}
      footer={
        hasLostImage && (
          <p className="mt-1 text-sm text-ink-soft">画像は、もう一度選び直してください</p>
        )
      }
    >
      {(control) => <input {...control} type="file" accept={IMAGE_ACCEPT} />}
    </Field>
  );
  if (!current || !hasImage) return input;

  return (
    <fieldset className="group space-y-3">
      <legend className="mb-1 font-bold">画像</legend>
      <div className="max-w-80 overflow-hidden rounded-lg border border-line">
        <EventImage event={current} />
      </div>
      <div className="flex flex-wrap gap-x-5">
        {ACTIONS.map(([value, label]) => (
          <label key={value} className="inline-flex min-h-11 cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="imageAction"
              value={value}
              defaultChecked={value === action}
              className="size-5 accent-primary"
            />
            {label}
          </label>
        ))}
      </div>
      {/* 画面の準備が終わる前に押されても欄が出るよう、CSS だけで切り替える */}
      <div className="hidden group-has-[[value=replace]:checked]:block">{input}</div>
    </fieldset>
  );
}
