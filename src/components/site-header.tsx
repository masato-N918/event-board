import Link from "next/link";
import { SiteNav } from "@/components/site-nav";
import { getCurrentUser } from "@/server/current-user";

export async function SiteHeader() {
  const user = await getCurrentUser();
  return (
    <header className="bg-sun">
      <div className="mx-auto flex min-h-16 w-[min(100%-2rem,70rem)] flex-wrap items-center justify-between py-2.5">
        <Link href="/" className="inline-flex min-h-11 items-center text-xl font-bold">
          つどいば
        </Link>
        <SiteNav displayName={user?.displayName ?? null} />
      </div>
    </header>
  );
}
