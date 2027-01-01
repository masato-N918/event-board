"use client";

import { type ComponentProps, useState } from "react";
import { Field, type FieldProps } from "@/components/field";
import { normalizeText } from "@/lib/normalize-text";
import { countCharacters } from "@/lib/text-length";

type Counter = {
  /** 指定すると、現在の文字数を表示する。超えても入力は止めず、送信したときに知らせる */
  maxCharacters?: number;
  defaultValue?: string;
};

function useCharacterCount({ maxCharacters, defaultValue = "" }: Counter) {
  const [count, setCount] = useState(() => countCharacters(normalizeText(defaultValue)));
  const footer = maxCharacters !== undefined && (
    <p
      className={`text-right text-sm ${count > maxCharacters ? "font-bold text-danger" : "text-ink-soft"}`}
    >
      {count.toLocaleString("ja-JP")} / {maxCharacters.toLocaleString("ja-JP")}文字
    </p>
  );
  return { footer, update: (value: string) => setCount(countCharacters(normalizeText(value))) };
}

type TextFieldProps = FieldProps & Counter & Omit<ComponentProps<"input">, keyof FieldProps>;

export function TextField({
  name,
  label,
  hint,
  error,
  showRequired,
  maxCharacters,
  defaultValue,
  ...input
}: TextFieldProps) {
  const { footer, update } = useCharacterCount({ maxCharacters, defaultValue });
  return (
    <Field {...{ name, label, hint, error, showRequired, footer }}>
      {(control) => (
        <input
          {...input}
          {...control}
          defaultValue={defaultValue}
          onChange={(event) => update(event.target.value)}
        />
      )}
    </Field>
  );
}

type TextAreaProps = FieldProps & Counter & Omit<ComponentProps<"textarea">, keyof FieldProps>;

export function TextAreaField({
  name,
  label,
  hint,
  error,
  showRequired,
  maxCharacters,
  defaultValue,
  ...textarea
}: TextAreaProps) {
  const { footer, update } = useCharacterCount({ maxCharacters, defaultValue });
  return (
    <Field {...{ name, label, hint, error, showRequired, footer }}>
      {(control) => (
        <textarea
          {...textarea}
          {...control}
          defaultValue={defaultValue}
          onChange={(event) => update(event.target.value)}
        />
      )}
    </Field>
  );
}
