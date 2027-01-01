/** UUID でない値をそのまま DB に渡すと例外になるため、問い合わせる前に確かめる。 */
export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}
