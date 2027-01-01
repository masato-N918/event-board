"use client";

import Link from "next/link";
import { useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { logOut } from "@/features/account/actions";

const item =
  "inline-flex min-h-11 w-full cursor-pointer items-center rounded-full px-3 hover:bg-white/50 sm:w-auto";

/** 幅 640px 未満では「メニュー」ボタンで開く。`displayName` が `null` なら未ログイン。 */
export function SiteNav({ displayName }: { displayName: string | null }) {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls="site-nav"
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex min-h-11 cursor-pointer items-center rounded-full border-2 border-ink px-3 hover:bg-white/50 sm:hidden"
      >
        メニュー
      </button>
      <nav
        id="site-nav"
        aria-label="メニュー"
        className={`${isOpen ? "flex" : "hidden"} basis-full flex-col gap-1 pt-2 sm:flex sm:basis-auto sm:flex-row sm:flex-wrap sm:items-center sm:pt-0`}
      >
        <Link
          href="/events/new"
          onClick={close}
          className="inline-flex min-h-11 items-center rounded-full bg-ink px-3 text-white hover:bg-[#4a3d37]"
        >
          イベントを投稿
        </Link>
        {displayName === null ? (
          <>
            <Link href="/login" onClick={close} className={item}>
              ログイン
            </Link>
            <Link href="/signup" onClick={close} className={item}>
              登録
            </Link>
          </>
        ) : (
          <>
            <Link href="/mypage" onClick={close} className={item}>
              マイページ
            </Link>
            <span className="px-3 font-bold sm:max-w-48">{displayName}</span>
            <form action={logOut} onSubmit={close}>
              <SubmitButton className={item}>ログアウト</SubmitButton>
            </form>
          </>
        )}
      </nav>
    </>
  );
}
