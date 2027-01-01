"use client";

import { useEffect, useRef } from "react";

/** 送信の結果が変わるたびに、最初のエラーの欄へ移動する。返した ref をフォームに付ける。 */
export function useFocusFirstError(state: unknown) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);
  return form;
}
