import Link from "next/link";
import { secondaryButton } from "@/components/button-styles";

type Props = {
  page: number;
  totalPages: number;
  buildUrl: (page: number) => string;
};

/** 「前へ」「次へ」と現在のページ。1ページに収まるなら何も出さない。 */
export function Pager({ page, totalPages, buildUrl }: Props) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="ページ移動" className="flex items-center justify-center gap-4">
      {page > 1 && (
        <Link href={buildUrl(page - 1)} className={secondaryButton}>
          前へ
        </Link>
      )}
      <span>
        {page} / {totalPages} ページ
      </span>
      {page < totalPages && (
        <Link href={buildUrl(page + 1)} className={secondaryButton}>
          次へ
        </Link>
      )}
    </nav>
  );
}
