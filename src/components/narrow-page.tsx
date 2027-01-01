import type { ReactNode } from "react";

/** 入力欄や短い案内だけの、幅の狭い画面の骨組み。 */
export function NarrowPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-[min(100%-2rem,42rem)] space-y-5 py-7">
      <h1 className="text-[clamp(1.5rem,1.2rem+1.4vw,2rem)] leading-snug font-bold">{title}</h1>
      {children}
    </main>
  );
}
