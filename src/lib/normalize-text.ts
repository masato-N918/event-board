/** 改行を LF にそろえ、前後の空白を除く。OS によって文字数が変わらないよう、検査の前に使う。 */
export function normalizeText(text: string): string {
  return text.replace(/\r\n?/g, "\n").trim();
}
