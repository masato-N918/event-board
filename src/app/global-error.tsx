"use client";

import { ErrorMessage } from "@/components/error-message";
import "./globals.css";

/** ヘッダーを含む共通部分で失敗したとき（DB の停止など）の画面。layout.tsx の代わりに使われる。 */
export default function GlobalError() {
  return (
    <html lang="ja">
      <body className="font-sans">
        <ErrorMessage retry={() => window.location.reload()} />
      </body>
    </html>
  );
}
