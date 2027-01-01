import "server-only";
import { z } from "zod";

const databaseSchema = z.object({
  DB_HOST: z.string().min(1),
  DB_PORT: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(65535)),
  DB_NAME: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_SSL: z.enum(["disable", "verify-full"]),
});

// 既定値は置かない。本番で指定を忘れると、コンテナと一緒に消える場所へ保存してしまうため
const imageSchema = z.discriminatedUnion("IMAGE_STORAGE", [
  z.object({ IMAGE_STORAGE: z.literal("local") }),
  z.object({
    IMAGE_STORAGE: z.literal("s3"),
    S3_BUCKET: z.string().min(1),
    AWS_REGION: z.string().min(1),
  }),
]);

const envSchema = databaseSchema.and(imageSchema);

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    // 秘密情報がログに残らないよう、値は出さずに名前だけを伝える
    const names = [...new Set(result.error.issues.map((issue) => issue.path.join(".")))];
    throw new Error(`環境変数が正しく設定されていません: ${names.join(", ")}`);
  }
  return result.data;
}

let cached: Env | undefined;

/** 最初に使うときに検査する。読み込んだ時点で検査すると、DB のないビルドが失敗するため。 */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
