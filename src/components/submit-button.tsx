"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** フォームの中に置く。二重に送られないよう、送信中は押せなくする。 */
export function SubmitButton({ children, className }: { children: ReactNode; className: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? "送信中…" : children}
    </button>
  );
}
