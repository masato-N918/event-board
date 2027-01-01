import { CategoryArt } from "@/components/category-art";
import type { EventCategory } from "@/lib/event-category";

type Props = { event: { title: string; category: EventCategory; imageUrl: string | null } };

/** イベントの画像。なければカテゴリごとの絵柄を出す。 */
export function EventImage({ event }: Props) {
  if (!event.imageUrl) return <CategoryArt category={event.category} />;
  return (
    // 比率を先に決めて、読み込み中に下の文字が動かないようにする
    <div className="aspect-video overflow-hidden bg-ground">
      {/* 保存するときに縮めてあり、S3 の URL は毎回変わるため、next/image の変換は使わない */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={event.imageUrl}
        alt={`${event.title}の画像`}
        className="block size-full object-cover"
      />
    </div>
  );
}
