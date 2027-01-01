import type { ReactNode } from "react";

/** 一覧に出すものがないときの案内。子要素には、次の行き先のリンクを置く。 */
export function EmptyPanel({ message, children }: { message: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-card border border-line bg-paper px-5 py-12 text-center">
      <p>{message}</p>
      {children}
    </div>
  );
}
