import type { ReactNode } from "react";

export type FieldProps = {
  name: string;
  label: string;
  hint?: string;
  error?: string;
  /** 「必須」の印を出すか。すべてが必須だと分かりきった画面では省く */
  showRequired?: boolean;
};

type ControlProps = {
  id: string;
  name: string;
  "aria-describedby": string | undefined;
  "aria-invalid": true | undefined;
  className: string;
};

type Props = FieldProps & {
  footer?: ReactNode;
  children: (control: ControlProps) => ReactNode;
};

/** ラベル・説明・エラーの骨組み。読み上げでも入力欄と結び付ける。 */
export function Field({ name, label, hint, error, showRequired, footer, children }: Props) {
  const hintId = `${name}-hint`;
  const errorId = `${name}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ");
  return (
    <div>
      <label htmlFor={name} className="mb-1 block font-bold">
        {label}
        {showRequired && <span className="ml-1.5 text-[0.8125rem] text-danger">必須</span>}
      </label>
      {hint && (
        <p id={hintId} className="mb-1 text-sm text-ink-soft">
          {hint}
        </p>
      )}
      {children({
        id: name,
        name,
        "aria-describedby": describedBy || undefined,
        "aria-invalid": error ? true : undefined,
        className: `block min-h-11 w-full min-w-0 rounded-lg bg-white px-3 py-2 ${
          error ? "border-2 border-danger" : "border border-field-line"
        }`,
      })}
      {error && (
        <p id={errorId} className="mt-1 text-[0.9rem] font-bold text-danger">
          {error}
        </p>
      )}
      {footer}
    </div>
  );
}
