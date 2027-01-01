import { z } from "zod";
import { normalizeText } from "@/lib/normalize-text";
import { countCharacters } from "@/lib/text-length";

/** 必須の文字列。前後の空白を除いて、1〜`max` 文字かを調べる。 */
export const requiredText = (max: number, error: string) =>
  z
    .string({ error })
    .transform(normalizeText)
    .refine(
      (value) => {
        const length = countCharacters(value);
        // NUL 文字は PostgreSQL に保存できない
        return length >= 1 && length <= max && !value.includes("\0");
      },
      { error },
    );
