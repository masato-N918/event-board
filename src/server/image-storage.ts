import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getEnv } from "@/server/env";

const URL_LIFETIME_SECONDS = 10 * 60;
const CONTENT_TYPE = "image/webp";

/** 画像の保存先。開発・テスト用のローカルと、本番用の S3 を同じ形で扱う。 */
export type ImageStorage = {
  put(key: string, data: Buffer): Promise<void>;
  /** ないものを消しても失敗にしない */
  delete(key: string): Promise<void>;
  /** 画像を表示する URL。通信は行わない */
  getUrl(key: string): Promise<string>;
  /** ローカルだけにある。S3 の画像は、ブラウザが署名付き URL で直接取りに行く */
  read?(key: string): Promise<Buffer | null>;
};

/** 保存名の形を確かめる。URL から受け取った値で、フォルダの外のファイルを読ませないため。 */
export function isImageKey(value: string): boolean {
  return /^events\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.webp$/.test(value);
}

export function createLocalStorage(root: string): ImageStorage {
  const toPath = (key: string) => {
    if (!isImageKey(key)) throw new Error("画像の保存名の形が正しくありません");
    return path.join(root, key);
  };
  return {
    async put(key, data) {
      const file = toPath(key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, data);
    },
    async delete(key) {
      await rm(toPath(key), { force: true });
    },
    async getUrl(key) {
      return `/dev-images/${key}`;
    },
    async read(key) {
      if (!isImageKey(key)) return null;
      try {
        return await readFile(toPath(key));
      } catch (error) {
        if (error instanceof Error && "code" in error && error.code === "ENOENT") return null;
        throw error;
      }
    },
  };
}

export function createS3Storage(client: S3Client, bucket: string): ImageStorage {
  return {
    async put(key, data) {
      await client.send(
        new PutObjectCommand({ Bucket: bucket, Key: key, Body: data, ContentType: CONTENT_TYPE }),
      );
    },
    async delete(key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
    async getUrl(key) {
      return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), {
        expiresIn: URL_LIFETIME_SECONDS,
      });
    },
  };
}

let cached: ImageStorage | undefined;

function createStorage(): ImageStorage {
  const env = getEnv();
  if (env.IMAGE_STORAGE === "s3") {
    return createS3Storage(new S3Client({ region: env.AWS_REGION }), env.S3_BUCKET);
  }
  return createLocalStorage(path.join(/* turbopackIgnore: true */ process.cwd(), ".data/images"));
}

export function getImageStorage(): ImageStorage {
  cached ??= createStorage();
  return cached;
}
