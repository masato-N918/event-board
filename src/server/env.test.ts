import { describe, expect, it } from "vitest";
import { parseEnv } from "@/server/env";

const valid = {
  DB_HOST: "127.0.0.1",
  DB_PORT: "5432",
  DB_NAME: "event_board",
  DB_USER: "event_board",
  DB_PASSWORD: "secret-value",
  DB_SSL: "disable",
  IMAGE_STORAGE: "local",
};

describe("parseEnv", () => {
  it("正しい値を読み取り、ポートを数値にする", () => {
    expect(parseEnv(valid)).toEqual({ ...valid, DB_PORT: 5432 });
  });

  it.each(Object.keys(valid))("%s がなければ、その名前を伝えて失敗する", (name) => {
    expect(() => parseEnv({ ...valid, [name]: undefined })).toThrow(name);
  });

  it.each([
    ["DB_PORT", "abc"],
    ["DB_PORT", "0"],
    ["DB_PORT", "65536"],
    ["DB_PASSWORD", ""],
    ["DB_SSL", "require"],
    ["IMAGE_STORAGE", "S3"],
  ])("%s が「%s」なら失敗する", (name, value) => {
    expect(() => parseEnv({ ...valid, [name]: value })).toThrow(name);
  });

  it("画像を S3 に保存するときだけ、バケット名とリージョンが必要になる", () => {
    const s3 = { ...valid, IMAGE_STORAGE: "s3", S3_BUCKET: "bucket", AWS_REGION: "ap-northeast-1" };
    expect(parseEnv(s3)).toEqual({ ...s3, DB_PORT: 5432 });
    expect(() => parseEnv({ ...s3, S3_BUCKET: undefined, AWS_REGION: "" })).toThrow(
      /: S3_BUCKET, AWS_REGION$/,
    );
  });

  it("エラーに値を含めない", () => {
    expect(() => parseEnv({ ...valid, DB_PORT: "wrong-port" })).toThrow(
      /^環境変数が正しく設定されていません: DB_PORT$/,
    );
  });
});
