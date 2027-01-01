"use client";

import { type ReactNode, useId, useRef } from "react";
import { dangerButton, secondaryButton } from "@/components/button-styles";
import { SubmitButton } from "@/components/submit-button";

type Props = {
  label: ReactNode;
  title: string;
  confirmLabel: string;
  action: () => void;
  /** 開くボタンの見た目。既定は、欄の幅いっぱいの赤いボタン */
  className?: string;
  /** 確認の文と、操作に失敗したときの文言。 */
  children?: ReactNode;
};

/** 元に戻せない操作のボタン。押すと確認を出し、確かめてから実行する。 */
export function ConfirmButton({
  label,
  title,
  confirmLabel,
  action,
  className = `${dangerButton} w-full`,
  children,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className={className}>
        {label}
      </button>
      {/* Esc で閉じることと、閉じたあと元のボタンに戻ることは、dialog の標準の動き */}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto w-[min(100%-2rem,28rem)] space-y-4 rounded-card p-6 text-ink backdrop:bg-ink/55"
      >
        <h2 id={titleId} className="text-xl font-bold">
          {title}
        </h2>
        {children}
        <form action={action} className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={() => dialog.current?.close()} className={secondaryButton}>
            やめる
          </button>
          <SubmitButton className={dangerButton}>{confirmLabel}</SubmitButton>
        </form>
      </dialog>
    </>
  );
}
