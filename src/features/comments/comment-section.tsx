import Link from "next/link";
import { secondaryButton } from "@/components/button-styles";
import { Pager } from "@/components/pager";
import { CommentForm } from "@/features/comments/comment-form";
import { DeleteCommentButton } from "@/features/comments/delete-comment-button";
import { formatDateTime } from "@/lib/date-time";
import { countPages } from "@/lib/pagination";
import { buildAuthUrl } from "@/lib/safe-next-path";
import type { CommentList } from "@/server/comments";

type Props = CommentList & { eventId: string; page: number };

/** イベント詳細のコメント欄。未ログインの人には件数だけを見せる。 */
export function CommentSection({ eventId, page, total, comments }: Props) {
  const buildUrl = (number: number) =>
    `/events/${eventId}${number > 1 ? `?commentsPage=${number}` : ""}#comments`;
  return (
    <>
      <h2 className="text-xl font-bold">コメント（{total.toLocaleString("ja-JP")}件）</h2>
      {comments === null ? (
        <Link href={buildAuthUrl("/login", `/events/${eventId}`)} className={secondaryButton}>
          ログインしてコメントを見る
        </Link>
      ) : (
        <>
          <CommentForm eventId={eventId} />
          {comments.length > 0 ? (
            <>
              <ul>
                {comments.map((comment) => (
                  <li key={comment.id} className="border-t border-line py-4">
                    <div className="flex min-h-11 flex-wrap items-center gap-x-3">
                      <strong>{comment.authorName}</strong>
                      {comment.isOrganizer && (
                        <span className="rounded-full bg-sun px-3 py-0.5 text-[0.8125rem] font-bold">
                          主催者
                        </span>
                      )}
                      <span className="text-sm text-ink-soft">
                        {formatDateTime(comment.createdAt)}
                      </span>
                      {comment.isMine && <DeleteCommentButton commentId={comment.id} />}
                    </div>
                    <p className="whitespace-pre-wrap">{comment.body}</p>
                  </li>
                ))}
              </ul>
              <Pager page={page} totalPages={countPages(total)} buildUrl={buildUrl} />
            </>
          ) : total > 0 ? (
            <>
              <p>このページにはコメントがありません</p>
              <Link href={buildUrl(1)} className={secondaryButton}>
                1ページ目へ
              </Link>
            </>
          ) : (
            <p className="text-ink-soft">まだコメントはありません</p>
          )}
        </>
      )}
    </>
  );
}
