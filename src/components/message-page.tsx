import type { ReactNode } from "react";

/** 「見つからない」「エラー」のように、短い文言とボタンだけを出す画面。 */
export function MessagePage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-[min(100%-2rem,42rem)] py-7">
      <div className="flex flex-col items-center gap-4 rounded-card border border-line bg-paper px-5 py-12 text-center">
        <h1 className="text-2xl leading-snug font-bold">{title}</h1>
        {children}
      </div>
    </main>
  );
}
