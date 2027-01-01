"use client";

import { primaryButton, secondaryButton } from "@/components/button-styles";
import { MessagePage } from "@/components/message-page";

/** 想定外のエラーの画面。原因は利用者に見せず、サーバーのログだけに残す。 */
export function ErrorMessage({ retry }: { retry: () => void }) {
  return (
    <MessagePage title="問題が発生しました">
      <title>エラー | つどいば</title>
      <p>時間をおいて、もう一度お試しください</p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={retry} className={primaryButton}>
          もう一度試す
        </button>
        {/* 壊れた状態を引き継がないよう、画面全体を読み込み直す */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className={secondaryButton}>
          イベント一覧へ
        </a>
      </div>
    </MessagePage>
  );
}
