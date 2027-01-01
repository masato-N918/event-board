import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { textLink } from "@/components/button-styles";
import { NarrowPage } from "@/components/narrow-page";
import { LogInForm } from "@/features/account/log-in-form";
import { buildAuthUrl, getSafeNextPath } from "@/lib/safe-next-path";
import { getCurrentUser } from "@/server/current-user";

export const metadata: Metadata = { title: "ログイン" };

export default async function Page({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/");
  const next = getSafeNextPath((await searchParams).next);
  return (
    <NarrowPage title="ログイン">
      <LogInForm next={next} />
      <p>
        はじめての方は
        <Link href={buildAuthUrl("/signup", next)} className={textLink}>
          アカウント登録
        </Link>
      </p>
    </NarrowPage>
  );
}
