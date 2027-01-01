"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { primaryButton } from "@/components/button-styles";
import { ConfirmButton } from "@/components/confirm-button";
import { Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { cancelRegistration, registerForEvent } from "@/features/registrations/actions";
import { getRegistrationErrorMessage } from "@/features/registrations/messages";
import type { RegistrationView } from "@/lib/registration-view";
import { buildAuthUrl } from "@/lib/safe-next-path";

type Props = { eventId: string; view: RegistrationView };

/**
 * 主催者でない人に見せる申込の欄。
 * 満員などで失敗するとボタンは消えるため、失敗の文言はボタンではなくこの欄が持つ。
 */
export function RegistrationPanel({ eventId, view }: Props) {
  const router = useRouter();
  const loginUrl = buildAuthUrl("/login", `/events/${eventId}`);

  const run = async (operation: typeof registerForEvent) => {
    const result = await operation(eventId);
    if (result.ok) return null;
    if (result.code === "UNAUTHENTICATED") {
      router.push(loginUrl);
      return null;
    }
    return getRegistrationErrorMessage(result.code);
  };
  const [registerError, register] = useActionState(() => run(registerForEvent), null);
  const [cancelError, cancel] = useActionState(() => run(cancelRegistration), null);
  const error = registerError ?? cancelError;

  return (
    <>
      {error && <Notice kind="error">{error}</Notice>}
      {view.startsWith("registered") && <p className="font-bold">申込済みです</p>}
      {(view === "registered" || view === "registered-closed") && (
        <ConfirmButton
          label="申込を取り消す"
          title="申込を取り消しますか？"
          confirmLabel="申込を取り消す"
          action={cancel}
        >
          {view === "registered-closed" && <p>締切を過ぎているため、申し込み直せません</p>}
        </ConfirmButton>
      )}
      {view === "closed" && <p className="font-bold">申込の受付は終了しました</p>}
      {view === "full" && <p className="font-bold">満員です</p>}
      {view === "login" && (
        <Link href={loginUrl} className={`${primaryButton} w-full`}>
          ログインして申し込む
        </Link>
      )}
      {view === "open" && (
        <form action={register}>
          <SubmitButton className={`${primaryButton} w-full`}>申し込む</SubmitButton>
        </form>
      )}
    </>
  );
}
