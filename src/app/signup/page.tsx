import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { textLink } from "@/components/button-styles";
import { NarrowPage } from "@/components/narrow-page";
import { SignUpForm } from "@/features/account/sign-up-form";
import { buildAuthUrl, getSafeNextPath } from "@/lib/safe-next-path";
import { getCurrentUser } from "@/server/current-user";

export const metadata: Metadata = { title: "アカウント登録" };

export default async function Page({ searchParams }: PageProps<"/signup">) {
  if (await getCurrentUser()) redirect("/");
  const next = getSafeNextPath((await searchParams).next);
  return (
    <NarrowPage title="アカウント登録">
      <SignUpForm next={next} />
      <p>
        アカウントをお持ちの方は
        <Link href={buildAuthUrl("/login", next)} className={textLink}>
          ログイン
        </Link>
      </p>
    </NarrowPage>
  );
}
