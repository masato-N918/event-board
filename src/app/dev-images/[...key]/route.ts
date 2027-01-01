import { getImageStorage } from "@/server/image-storage";

/** 開発用の画像の表示。S3 に保存する本番では、常に 404 を返す。 */
export async function GET(_request: Request, { params }: RouteContext<"/dev-images/[...key]">) {
  const { key } = await params;
  const image = await getImageStorage().read?.(key.join("/"));
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image), {
    headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff" },
  });
}
