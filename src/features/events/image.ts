/** 受け付ける画像の大きさの上限。画面とサーバーの両方で確かめる。 */
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** ファイルを選ぶ画面での絞り込み。申告にすぎないため、サーバーでは中身を確かめる。 */
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";
