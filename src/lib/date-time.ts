// 日本には夏時間がないため、差は常に9時間でよい
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

const formatter = new Intl.DateTimeFormat("ja-JP", {
  // 実行環境のタイムゾーンに頼らない
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  weekday: "short",
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
});

function formatParts(date: Date): { day: string; time: string } {
  const parts = new Map(formatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return {
    day: `${parts.get("year")}年${parts.get("month")}月${parts.get("day")}日(${parts.get("weekday")})`,
    time: `${Number(parts.get("hour"))}:${parts.get("minute")}`,
  };
}

/** `2027年1月15日(金) 19:00` の形にする。 */
export function formatDateTime(date: Date): string {
  const { day, time } = formatParts(date);
  return `${day} ${time}`;
}

/** 同じ日に終わるなら、終了は時刻だけにする。 */
export function formatPeriod(startsAt: Date, endsAt: Date): string {
  const start = formatParts(startsAt);
  const end = formatParts(endsAt);
  const endText = start.day === end.day ? end.time : `${end.day} ${end.time}`;
  return `${start.day} ${start.time}〜${endText}`;
}

/** `datetime-local` の欄に入れる値（`2027-01-15T19:00`）にする。 */
export function toDateTimeInput(date: Date): string {
  return new Date(date.getTime() + JST_OFFSET_MS).toISOString().slice(0, 16);
}

/** `datetime-local` の値を日本時間として読む。形式の誤りや、実在しない日時なら `null`。 */
export function parseDateTimeInput(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+09:00`);
  // 2月30日などは3月に繰り越されることがあるため、元の値に戻るかで確かめる
  return !Number.isNaN(date.getTime()) && toDateTimeInput(date) === value ? date : null;
}
