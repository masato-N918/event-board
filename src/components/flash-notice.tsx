"use client";

import { useEffect } from "react";
import { Notice } from "@/components/notice";

/** 成功のお知らせ。再読み込みや URL の共有で何度も出ないよう、表示したら URL から消す。 */
export function FlashNotice({ message }: { message: string }) {
  // 同じ文言のお知らせが続いても消せるよう、表示が更新されるたびに確かめる
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("notice")) return;
    url.searchParams.delete("notice");
    window.history.replaceState(null, "", url);
  });
  return <Notice kind="success">{message}</Notice>;
}
