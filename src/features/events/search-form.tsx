import Form from "next/form";
import Link from "next/link";
import { primaryButton, textLink } from "@/components/button-styles";
import { SelectField } from "@/components/select-field";
import { TextField } from "@/components/text-field";
import { buildEventListUrl, type EventSearch } from "@/features/events/search-params";
import { EVENT_CATEGORIES, EVENT_CATEGORY_LABELS } from "@/lib/event-category";

const CATEGORY_OPTIONS = EVENT_CATEGORIES.map((value) => ({
  value,
  label: EVENT_CATEGORY_LABELS[value],
}));

/** 条件は URL に残す。GET で送るため、JavaScript が動かなくても検索できる。 */
export function SearchForm({ conditions, errors }: Omit<EventSearch, "page">) {
  return (
    // 「条件を消す」や「戻る」で URL が変わったときに、欄の中身も合わせるため key で作り直す
    <details
      key={buildEventListUrl(conditions, 1)}
      open={Object.keys(errors).length > 0}
      className="group rounded-card border border-line bg-paper px-5 py-2 sm:py-5 sm:[&::details-content]:[content-visibility:visible]"
    >
      {/* 640px 以上では、折りたたまずに常に表示する */}
      <summary className="flex min-h-11 cursor-pointer items-center justify-between font-bold sm:hidden">
        条件を指定して探す
        <span aria-hidden="true" className="text-primary-dark">
          <span className="group-open:hidden">開く</span>
          <span className="hidden group-open:inline">閉じる</span>
        </span>
      </summary>
      <Form action="/" role="search" className="max-sm:py-3">
        <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1.2fr_1fr_1fr]">
          <TextField
            name="q"
            label="キーワード"
            type="search"
            defaultValue={conditions.q ?? ""}
            error={errors.q}
            autoFocus={Boolean(errors.q)}
          />
          <SelectField
            name="category"
            label="カテゴリ"
            emptyLabel="すべて"
            options={CATEGORY_OPTIONS}
            defaultValue={conditions.category ?? ""}
          />
          <TextField
            name="from"
            label="開催日（から）"
            type="date"
            defaultValue={conditions.from ?? ""}
          />
          <TextField
            name="to"
            label="開催日（まで）"
            type="date"
            defaultValue={conditions.to ?? ""}
            error={errors.to}
            autoFocus={Boolean(errors.to) && !errors.q}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              name="available"
              value="1"
              defaultChecked={conditions.available}
              className="size-5 accent-primary"
            />
            申込できるものだけ
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/" className={textLink}>
              条件を消す
            </Link>
            <button type="submit" className={primaryButton}>
              検索
            </button>
          </div>
        </div>
      </Form>
    </details>
  );
}
