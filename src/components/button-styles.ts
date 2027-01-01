const base =
  "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border-2 px-5 py-1.5 font-bold disabled:cursor-progress disabled:border-[#e8e2da] disabled:bg-[#e8e2da] disabled:text-[#57504b]";

/** 主なボタン。リンクをボタンの見た目にするときにも使う（ほかの2つも同じ）。 */
export const primaryButton = `${base} border-primary bg-primary text-white hover:bg-primary-dark`;

export const secondaryButton = `${base} border-field-line bg-paper hover:bg-ground`;

/** 削除・取り消しに使う。 */
export const dangerButton = `${base} border-danger bg-paper text-danger hover:bg-danger-bg`;

export const textLink = "inline-flex min-h-11 items-center text-primary-dark underline";
