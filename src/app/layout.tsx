import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "つどいば", template: "%s | つどいば" },
  description: "勉強会や交流会などのイベントを掲示し、参加者を募集できるアプリです。",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body className="font-sans">
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
