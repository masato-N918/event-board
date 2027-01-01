"use client";

import { useEffect } from "react";
import { Notice } from "@/components/notice";

/** 成功のお知らせ。再読み込みや URL の共有で何度も出ないよう、表示したら URL から消す。 */
export function FlashNotice({ message }: { message: string }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("notice");
    window.history.replaceState(null, "", url);
  }, [message]);
  return <Notice kind="success">{message}</Notice>;
}
