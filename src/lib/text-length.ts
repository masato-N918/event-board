/**
 * 文字数をコードポイント単位で数える。
 * `length` は絵文字を2文字と数え、DB の `char_length` と結果が合わないため使わない。
 */
export function countCharacters(text: string): number {
  return [...text].length;
}
