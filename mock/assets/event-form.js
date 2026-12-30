// S03 イベント投稿と S04 イベント編集で共通の入力欄。
window.renderEventForm = ({ view, showError, setupForm, fillArt, CATEGORIES }, mode) => {
  const isEdit = mode === "edit";
  const form = document.getElementById("event-form");
  const $ = (id) => document.getElementById(id);
  const required = '<span class="required">必須</span>';
  const options = Object.entries(CATEGORIES)
    .map(([value, text]) => `<option value="${value}">${text}</option>`)
    .join("");
  const imageHint = "JPEG・PNG・WebP、5MBまで";

  form.innerHTML = `
    <div class="field">
      <label for="title">タイトル${required}</label>
      <input class="input" id="title" type="text" required data-max="60" />
    </div>
    <div class="field">
      <label for="description">説明${required}</label>
      <textarea class="input" id="description" rows="8" required data-max="2000"></textarea>
    </div>
    <div class="field">
      <label for="category">カテゴリ${required}</label>
      <select class="input" id="category" required><option value="">選んでください</option>${options}</select>
    </div>
    <div class="two">
      <div class="field">
        <label for="starts-at">開始日時（日本時間）${required}</label>
        <input class="input" id="starts-at" type="datetime-local" required />
      </div>
      <div class="field">
        <label for="ends-at">終了日時（日本時間）${required}</label>
        <input class="input" id="ends-at" type="datetime-local" required />
      </div>
    </div>
    <div class="field">
      <label for="location">場所${required}</label>
      <p class="hint" id="location-hint">オンラインの場合もここに書いてください</p>
      <input class="input" id="location" type="text" required data-max="100" aria-describedby="location-hint" />
    </div>
    <div class="two">
      <div class="field">
        <label for="capacity">定員（人）${required}</label>
        <input class="input" id="capacity" type="number" inputmode="numeric" min="1" max="1000" required />
        <p class="hint" id="capacity-hint" data-show="state=applied,capacity">現在の申込数：12人</p>
      </div>
      <div class="field">
        <label for="deadline">申込締切（日本時間）${required}</label>
        <input class="input" id="deadline" type="datetime-local" required />
      </div>
    </div>
    ${
      isEdit
        ? `<fieldset>
            <legend>画像</legend>
            <div class="current-image"><div id="current-image"></div></div>
            <div class="row">
              <label class="check"><input type="radio" name="image-action" value="keep" checked />そのまま</label>
              <label class="check"><input type="radio" name="image-action" value="replace" />差し替える</label>
              <label class="check"><input type="radio" name="image-action" value="remove" />外す</label>
            </div>
            <div class="field" id="image-field" hidden>
              <label for="image">新しい画像</label>
              <p class="hint" id="image-hint">${imageHint}</p>
              <input class="input" id="image" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="image-hint" />
            </div>
          </fieldset>`
        : `<div class="field">
            <label for="image">画像（任意）</label>
            <p class="hint" id="image-hint">${imageHint}</p>
            <input class="input" id="image" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="image-hint" />
          </div>`
    }
    <div class="row">
      <button class="btn primary" type="submit">${isEdit ? "保存する" : "投稿する"}</button>
      ${isEdit ? '<a class="btn" href="event.html">やめる</a>' : ""}
    </div>`;

  const messages = {
    title: "タイトルは1〜60文字で入力してください",
    description: "説明は1〜2,000文字で入力してください",
    category: "カテゴリを選んでください",
    "starts-at": "開始日時は現在より後にしてください",
    "ends-at": "終了日時は開始日時より後にしてください",
    location: "場所は1〜100文字で入力してください",
    capacity: "定員は1〜1,000の整数で入力してください",
    deadline: "申込締切は現在より後で、開始日時以前にしてください",
  };
  const fill = (values) => {
    for (const [id, value] of Object.entries(values)) $(id).value = value;
  };
  const sample = {
    title: "金曜夜のもくもく会",
    description: "それぞれの作業を持ち寄って、静かに集中する会です。\nプログラミング、読書、資格の勉強など、内容は自由です。",
    category: "study",
    "starts-at": "2027-01-15T19:00",
    "ends-at": "2027-01-15T21:00",
    location: "コワーキングスペース ひだまり 2階",
    capacity: 20,
    deadline: "2027-01-14T18:00",
  };

  if (isEdit) {
    fill(sample);
    $("capacity").setAttribute("aria-describedby", "capacity-hint");
    fillArt($("current-image"), "study", true, sample.title);
    for (const radio of form.elements["image-action"]) {
      radio.addEventListener("change", () => {
        $("image-field").hidden = radio.value !== "replace";
      });
    }
  }
  if (view.state === "capacity") {
    $("capacity").value = 10;
    showError($("capacity"), "定員は、現在の申込数より少なくできません");
  }
  if (view.state === "errors") {
    fill({
      title: "あ".repeat(61),
      "starts-at": "2027-01-09T19:00",
      "ends-at": "2027-01-09T19:00",
      capacity: 0,
      deadline: "2027-01-10T18:00",
    });
    for (const id of Object.keys(messages)) showError($(id), messages[id]);
  }
  const imageErrors = {
    "image-size": "画像は5MB以下にしてください",
    "image-type": "JPEG・PNG・WebP の画像を選んでください（大きすぎる画像は使えません）",
    "image-upload": "画像を保存できませんでした。時間をおいて、もう一度お試しください",
  };
  if (Object.hasOwn(imageErrors, view.state)) {
    fill(sample);
    showError($("image"), imageErrors[view.state]);
    const again = document.createElement("p");
    again.className = "hint";
    again.textContent = "画像は、もう一度選び直してください";
    $("image-error").after(again);
  }

  setupForm(form, messages, `event.html?notice=${isEdit ? "updated" : "created"}`, "organizer");
};
