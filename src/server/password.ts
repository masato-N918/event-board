import "server-only";
import { argon2, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const argon2Async = promisify(argon2);

// OWASP が Argon2id に勧める最小の設定。メモリは KiB 単位
const MEMORY = 19456;
const PASSES = 2;
const PARALLELISM = 1;
const SALT_BYTES = 16;
const HASH_BYTES = 32;

const HASH_PATTERN =
  /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

const encode = (bytes: Buffer) => bytes.toString("base64").replace(/=+$/, "");

/** 設定とソルトも一緒に残す。あとで設定を強くしても、古いハッシュを照合できるようにするため。 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const hash = await argon2Async("argon2id", {
    message: password,
    nonce: salt,
    memory: MEMORY,
    passes: PASSES,
    parallelism: PARALLELISM,
    tagLength: HASH_BYTES,
  });
  return `$argon2id$v=19$m=${MEMORY},t=${PASSES},p=${PARALLELISM}$${encode(salt)}$${encode(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [, memory, passes, parallelism, salt, hash] = HASH_PATTERN.exec(stored) ?? [];
  if (!memory || !passes || !parallelism || !salt || !hash) {
    // 値はログに残さない
    throw new Error("保存されたパスワードのハッシュの形式が正しくありません");
  }
  const expected = Buffer.from(hash, "base64");
  const actual = await argon2Async("argon2id", {
    message: password,
    nonce: Buffer.from(salt, "base64"),
    memory: Number(memory),
    passes: Number(passes),
    parallelism: Number(parallelism),
    tagLength: expected.length,
  });
  return timingSafeEqual(actual, expected);
}

/**
 * 登録のないメールアドレスのときに照合する、どのパスワードとも一致しない値。
 * 同じ量の計算をして、応答時間の差から登録の有無が分からないようにする。
 */
export const DUMMY_PASSWORD_HASH = `$argon2id$v=19$m=${MEMORY},t=${PASSES},p=${PARALLELISM}$${encode(randomBytes(SALT_BYTES))}$${encode(randomBytes(HASH_BYTES))}`;
