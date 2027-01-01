import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { IMAGE_MAX_BYTES } from "@/features/events/image";
import type { ActionResult } from "@/lib/action-result";
import { getImageStorage } from "@/server/image-storage";

const MAX_PIXELS = 50_000_000;
const MAX_SIDE = 1600;

/** イベントを保存するときの、画像の扱い。 */
export type ImageChange = { kind: "keep" } | { kind: "remove" } | { kind: "replace"; file: Blob };

/** 先頭のバイトで形式を見分ける。sharp は GIF や SVG なども読めるため、先に絞り込む。 */
function isSupportedFormat(data: Buffer): boolean {
  const isJpeg = data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  const isPng = data.subarray(0, 8).equals(Buffer.from("\x89PNG\r\n\x1a\n", "latin1"));
  const isWebp =
    data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP";
  return isJpeg || isPng || isWebp;
}

/** 受け取った画像を確かめ、向きを直して縮め、メタデータのない WebP に変える。 */
export async function processEventImage(file: Blob): Promise<ActionResult<Buffer>> {
  if (file.size > IMAGE_MAX_BYTES) return { ok: false, code: "IMAGE_TOO_LARGE" };
  const data = Buffer.from(await file.arrayBuffer());
  if (!isSupportedFormat(data)) return { ok: false, code: "IMAGE_INVALID" };
  try {
    // メタデータは、残すよう指定しない限り出力に含まれない。動く画像は最初の1コマだけを読む
    const converted = await sharp(data, { limitInputPixels: MAX_PIXELS, failOn: "error" })
      .autoOrient()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .webp()
      .toBuffer();
    return { ok: true, data: converted };
  } catch {
    // 壊れている、または画素数が多すぎる
    return { ok: false, code: "IMAGE_INVALID" };
  }
}

/** 画像を変換して保存し、保存名を返す。元のファイル名は使わない。 */
export async function saveImage(file: Blob): Promise<ActionResult<string>> {
  const image = await processEventImage(file);
  if (!image.ok) return image;
  const key = `events/${randomUUID()}.webp`;
  try {
    await getImageStorage().put(key, image.data);
  } catch (error) {
    console.error("画像を保存できませんでした", key, error);
    return { ok: false, code: "IMAGE_UPLOAD_FAILED" };
  }
  return { ok: true, data: key };
}

/** 画像を消す。失敗しても利用者の操作は成功しているため、あとで消せるよう保存名をログに残す。 */
export async function deleteImage(key: string): Promise<void> {
  try {
    await getImageStorage().delete(key);
  } catch (error) {
    console.error("画像を消せませんでした", key, error);
  }
}
