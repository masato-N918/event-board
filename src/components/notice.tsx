import type { ReactNode } from "react";

/** 操作の結果を伝える。失敗は、読み上げでもすぐに伝わるよう `alert` にする。 */
export function Notice({ kind, children }: { kind: "success" | "error"; children: ReactNode }) {
  const isError = kind === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`rounded-[10px] border border-current px-4 py-3 font-bold ${
        isError ? "bg-danger-bg text-danger" : "bg-ok-bg text-ok"
      }`}
    >
      {children}
    </p>
  );
}
