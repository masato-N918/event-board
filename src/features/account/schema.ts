import { z } from "zod";
import { normalizeText } from "@/lib/normalize-text";
import { countCharacters } from "@/lib/text-length";

const EMAIL_MAX = 254;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
export const DISPLAY_NAME_MAX = 30;

const MESSAGES = {
  displayName: `表示名は1〜${DISPLAY_NAME_MAX}文字で入力してください`,
  email: "メールアドレスの形式で入力してください",
  password: `パスワードは${PASSWORD_MIN}〜${PASSWORD_MAX}文字で入力してください`,
};

const isLengthBetween = (text: string, min: number, max: number) => {
  const length = countCharacters(text);
  return length >= min && length <= max;
};

// PostgreSQL の text に保存できず、そのまま渡すと想定外の例外になる
const hasNull = (text: string) => text.includes("\0");

const emailFormat = z.email();

export const signUpSchema = z.object({
  displayName: z
    .string({ error: MESSAGES.displayName })
    .transform(normalizeText)
    .refine((name) => isLengthBetween(name, 1, DISPLAY_NAME_MAX) && !hasNull(name), {
      error: MESSAGES.displayName,
    }),
  email: z
    .string({ error: MESSAGES.email })
    .transform(normalizeText)
    .refine(
      (email) => isLengthBetween(email, 1, EMAIL_MAX) && emailFormat.safeParse(email).success,
      { error: MESSAGES.email },
    ),
  // 空白も文字として扱うため、取り除かない
  password: z
    .string({ error: MESSAGES.password })
    .refine((password) => isLengthBetween(password, PASSWORD_MIN, PASSWORD_MAX), {
      error: MESSAGES.password,
    }),
});

/** 違反しても項目ごとの文言は出さず、ログインの失敗と同じ扱いにする（F01 の4章）。 */
export const logInSchema = z.object({
  email: z
    .string()
    .transform(normalizeText)
    .refine((email) => isLengthBetween(email, 1, EMAIL_MAX) && !hasNull(email)),
  password: z.string().refine((password) => isLengthBetween(password, 1, PASSWORD_MAX)),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type LogInInput = z.infer<typeof logInSchema>;
