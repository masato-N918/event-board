"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { secondaryButton } from "@/components/button-styles";
import { Notice } from "@/components/notice";
import { setFavorite } from "@/features/favorites/actions";
import { getFavoriteErrorMessage } from "@/features/favorites/messages";
import { UNEXPECTED_ERROR_MESSAGE } from "@/lib/action-result";
import { buildAuthUrl } from "@/lib/safe-next-path";

// 押した状態は、色だけでなく星の塗りつぶしでも示す
const style = `${secondaryButton} gap-1.5 aria-pressed:border-[#b87a00] aria-pressed:bg-[#fff1c9] aria-pressed:text-community aria-pressed:[&_svg]:fill-[#f2a900]`;

function Star() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-[1.4rem] fill-none stroke-current stroke-2 [stroke-linejoin:round]"
    >
      <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.3l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8Z" />
    </svg>
  );
}

type Props = { eventId: string; isFavorite: boolean; isLoggedIn: boolean };

export function FavoriteButton({ eventId, isFavorite, isLoggedIn }: Props) {
  const router = useRouter();
  const loginUrl = buildAuthUrl("/login", `/events/${eventId}`);
  const [isPending, startTransition] = useTransition();
  // 結果を待たずに表示を変える。失敗したら、自動で元の値に戻る
  const [isShown, setShown] = useOptimistic(isFavorite);
  const [error, setError] = useState<string | null>(null);

  if (!isLoggedIn) {
    return (
      <Link href={loginUrl} className={style}>
        <Star />
        お気に入り
      </Link>
    );
  }

  const toggle = () => {
    // disabled にするとフォーカスが外れるため、送信中の操作はここで無視する
    if (isPending) return;
    setError(null);
    startTransition(async () => {
      setShown(!isFavorite);
      let message: string | null = null;
      try {
        const result = await setFavorite(eventId, !isFavorite);
        if (!result.ok && result.code === "UNAUTHENTICATED") router.push(loginUrl);
        else if (!result.ok) message = getFavoriteErrorMessage(result.code);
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
        <Star />
        お気に入り
      </button>
      {error && <Notice kind="error">{error}</Notice>}
    </div>
  );
}
