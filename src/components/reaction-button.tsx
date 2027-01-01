"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { secondaryButton } from "@/components/button-styles";
import { Notice } from "@/components/notice";
import { type ActionResult, type ErrorCode, UNEXPECTED_ERROR_MESSAGE } from "@/lib/action-result";
import { buildAuthUrl } from "@/lib/safe-next-path";

type Props = {
  eventId: string;
  label: string;
  /** アイコンの線。24×24 の範囲に描く */
  iconPath: string;
  /** 押した状態の色。`aria-pressed:` を付けて書く */
  pressedStyle: string;
  isOn: boolean;
  /** 指定すると、ラベルの横に件数を出す */
  count?: number;
  isLoggedIn: boolean;
  action: (eventId: string, shouldTurnOn: boolean) => Promise<ActionResult<unknown>>;
};

const getErrorMessage = (code: ErrorCode) =>
  code === "NOT_FOUND" ? "イベントが見つかりません" : UNEXPECTED_ERROR_MESSAGE;

/** お気に入りといいねのボタン。未ログインなら、ログイン画面へのリンクにする。 */
export function ReactionButton({
  eventId,
  label,
  iconPath,
  pressedStyle,
  isOn,
  count,
  isLoggedIn,
  action,
}: Props) {
  const router = useRouter();
  const loginUrl = buildAuthUrl("/login", `/events/${eventId}`);
  const [isPending, startTransition] = useTransition();
  // 結果を待たずに表示を変える。失敗したら、自動で元の値に戻る
  const [isShown, setShown] = useOptimistic(isOn);
  const [error, setError] = useState<string | null>(null);

  // 押した状態は、色だけでなくアイコンの塗りつぶしでも示す
  const style = `${secondaryButton} gap-1.5 ${pressedStyle}`;
  const content = (
    <>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-[1.4rem] fill-none stroke-current stroke-2 [stroke-linejoin:round]"
      >
        <path d={iconPath} />
      </svg>
      {label}
      {count !== undefined && <span>{count + Number(isShown) - Number(isOn)}</span>}
    </>
  );

  if (!isLoggedIn) {
    return (
      <Link href={loginUrl} className={style}>
        {content}
      </Link>
    );
  }

  const toggle = () => {
    // disabled にするとフォーカスが外れるため、送信中の操作はここで無視する
    if (isPending) return;
    setError(null);
    startTransition(async () => {
      setShown(!isOn);
      let message: string | null = null;
      try {
        const result = await action(eventId, !isOn);
        if (!result.ok && result.code === "UNAUTHENTICATED") router.push(loginUrl);
        else if (!result.ok) message = getErrorMessage(result.code);
      } catch {
        // 通信の失敗で画面全体をエラーにせず、表示を元に戻して伝える
        message = UNEXPECTED_ERROR_MESSAGE;
      }
      startTransition(() => setError(message));
    });
  };

  return (
    <div className="space-y-3">
      <button type="button" aria-pressed={isShown} onClick={toggle} className={style}>
        {content}
      </button>
      {error && <Notice kind="error">{error}</Notice>}
    </div>
  );
}
