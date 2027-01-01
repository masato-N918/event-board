import type { ComponentProps } from "react";
import { Field, type FieldProps } from "@/components/field";

type Props = FieldProps &
  Omit<ComponentProps<"select">, keyof FieldProps | "children" | "defaultValue"> & {
    defaultValue?: string;
    /** 何も選んでいないときの表示 */
    emptyLabel: string;
    options: { value: string; label: string }[];
  };

export function SelectField({
  name,
  label,
  hint,
  error,
  showRequired,
  defaultValue,
  emptyLabel,
  options,
  ...select
}: Props) {
  return (
    <Field {...{ name, label, hint, error, showRequired }}>
      {(control) => (
        // 送信後に React がフォームを戻すとき、select だけは新しい defaultValue が使われない。
        // key を変えて作り直し、選んだ値を残す
        <select key={defaultValue} {...select} {...control} defaultValue={defaultValue}>
          <option value="">{emptyLabel}</option>
          {options.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
