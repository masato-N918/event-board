// 静的モックの動き。申込や投稿の結果は保存せず、URL の値で表示を切り替えるだけにする。
// file:// で開けるよう、ES modules は使わない。
(() => {
  "use strict";

  const page = window.MOCK_PAGE || {};
  const params = new URLSearchParams(location.search);
  const file = location.pathname.split("/").pop() || "index.html";
  const ROLES = [
    ["guest", "未ログイン"],
    ["attendee", "参加者（佐藤 みなみ）"],
    ["organizer", "主催者（田中 はるか）"],
  ];
  const SCREENS = [
    ["S01 イベント一覧", "index.html"],
    ["S02 イベント詳細", "event.html"],
    ["S03 イベント投稿", "event-new.html", ["attendee", "organizer"]],
    ["S04 イベント編集", "event-edit.html", ["organizer"]],
    ["S05 参加者一覧", "attendees.html", ["organizer"]],
    ["S06 マイページ", "mypage.html", ["attendee", "organizer"]],
    ["S07 アカウント登録", "signup.html", ["guest"]],
    ["S08 ログイン", "login.html", ["guest"]],
    ["S90 見つからない", "not-found.html"],
    ["S91 エラー", "error.html"],
  ];
  const NAMES = { attendee: "佐藤 みなみ", organizer: "田中 はるか" };

  const pick = (value, options) =>
    options.some(([key]) => key === value) ? value : options[0][0];

  // ---- 現在の表示条件 ----
  const view = { as: pick(params.get("as"), ROLES) };
  const switches = [
    ...(page.states ? [{ name: "state", label: "画面の状態", options: page.states }] : []),
    ...(page.extras || []),
  ];
  for (const item of switches) view[item.name] = pick(params.get(item.name), item.options);
  // 申込済みになれるのは参加者だけなので、ほかの人では同じ時期の表示に読み替える
  if (page.normalize) page.normalize(view, params);
  window.MOCK_VIEW = view;

  // ---- 権限（画面設計書1章） ----
  if (page.access && view.as === "guest") {
    location.replace(`login.html?next=${encodeURIComponent(file + location.search)}`);
    return;
  }
  if (page.access === "organizer" && view.as !== "organizer") {
    location.replace(`not-found.html?as=${view.as}`);
    return;
  }
  if (page.guestOnly && view.as !== "guest") {
    location.replace(`index.html?as=${view.as}`);
    return;
  }

  // ---- URL ----
  // モックの中の画面だけを移動先として認める
  const isLocal = (href) => /^[a-z-]+\.html([?#]|$)/.test(href || "");
  const withRole = (href, role = view.as) => {
    const [beforeHash, hash] = href.split("#");
    const [path, query] = beforeHash.split("?");
    const next = new URLSearchParams(query);
    next.set("as", role);
    return `${path}?${next}${hash ? `#${hash}` : ""}`;
  };
  const loginUrl = () => {
    const back = new URLSearchParams(location.search);
    back.delete("notice");
    return `login.html?next=${encodeURIComponent(`${file}?${back}`)}`;
  };

  // ---- 仮のデータ（現在は 2027年1月10日(日) 12:00 とする） ----
  const CATEGORIES = {
    study: "勉強会",
    social: "交流会",
    sports: "スポーツ",
    arts: "音楽・アート",
    community: "地域・ボランティア",
    other: "その他",
  };
  const STATUS = {
    open: "受付中",
    full: "満員",
    closed: "締切",
    ongoing: "開催中",
    ended: "終了",
    canceled: "開催中止",
  };
  // [タイトル, カテゴリ, 開始日時, 場所, 申込数, 定員, 状態, 画像あり]
  const EVENTS = [
    ["朝の公園ランニング 5km", "sports", "2027年1月11日(月) 7:00", "みどり中央公園 噴水前", 8, 15, "closed"],
    ["はじめてのボードゲーム会", "social", "2027年1月11日(月) 13:00", "さくら市民会館 201号室", 12, 12, "full", 1],
    ["TypeScript 型パズルの会", "study", "2027年1月12日(火) 19:30", "オンライン（URL は前日に案内）", 21, 40, "open"],
    ["水彩で描く冬の野菜", "arts", "2027年1月13日(水) 10:00", "アトリエこもれび", 5, 8, "open", 1],
    ["平日夜のバドミントン", "sports", "2027年1月13日(水) 19:00", "さくら市民体育館 第2競技場", 16, 16, "full"],
    ["駅前花だんの植え替え", "community", "2027年1月14日(木) 9:00", "さくら駅 南口広場", 6, 30, "open"],
    ["金曜夜のもくもく会", "study", "2027年1月15日(金) 19:00", "コワーキングスペース ひだまり 2階", 12, 20, "open", 1],
    ["アコースティックギターを持ち寄る夜", "arts", "2027年1月15日(金) 20:00", "喫茶 ゆうやけ", 9, 10, "open"],
    ["親子で楽しむ凧づくり", "community", "2027年1月16日(土) 10:00", "さくら市民会館 工作室", 18, 24, "open", 1],
    ["20代・30代の読書交流会", "social", "2027年1月16日(土) 14:00", "ブックカフェ つばめ", 14, 14, "full"],
    ["初心者歓迎 ボルダリング体験", "sports", "2027年1月16日(土) 15:00", "クライミングジム いわば", 7, 12, "open"],
    ["不要になった本の交換市", "other", "2027年1月17日(日) 11:00", "みどり図書館 1階ロビー", 33, 100, "open"],
    ["React ハンズオン：小さなアプリを作って、公開するところまで一日でやってみよう", "study", "2027年1月17日(日) 13:00", "さくら産業プラザ 5階 大会議室", 28, 30, "open", 1],
    ["海岸の清掃とあたたかい豚汁", "community", "2027年1月17日(日) 14:00", "しおかぜ海岸 東側駐車場", 41, 60, "open"],
    ["英会話カフェ 〜週末の出来事を話そう〜", "social", "2027年1月18日(月) 19:00", "カフェ マーガレット", 6, 10, "open"],
    ["データベース設計を語る会", "study", "2027年1月19日(火) 19:30", "オンライン", 52, 100, "open"],
    ["フィルムカメラで街歩き", "arts", "2027年1月20日(水) 10:30", "さくら駅 改札前 集合", 8, 8, "full", 1],
    ["みそづくり教室", "other", "2027年1月21日(木) 10:00", "みどり公民館 調理室", 11, 16, "open"],
    ["ゆるやかヨガとお茶の時間", "sports", "2027年1月22日(金) 10:00", "和室スタジオ なごみ", 9, 12, "open"],
    ["スタートアップの夜話", "social", "2027年1月22日(金) 19:00", "さくら産業プラザ 1階 ラウンジ", 37, 50, "open"],
    ["小さな合唱ワークショップ", "arts", "2027年1月23日(土) 13:30", "さくら市民会館 音楽室", 19, 25, "open"],
    ["防災さんぽ 〜避難所まで歩いてみる〜", "community", "2027年1月24日(日) 9:30", "みどり小学校 正門", 13, 40, "open"],
    ["テスト自動化の入門", "study", "2027年1月26日(火) 19:00", "コワーキングスペース ひだまり 2階", 4, 20, "open"],
    ["天体観測と冬の星座", "other", "2027年1月30日(土) 18:30", "みどり丘公園 展望広場", 22, 35, "open", 1],
  ].map(([title, category, when, place, count, capacity, status, hasPhoto]) => ({
    title, category, when, place, count, capacity, status, hasPhoto: Boolean(hasPhoto),
  }));
  window.MOCK_EVENTS = EVENTS;

  // ---- 絵柄 ----
  const ART = {
    study: '<path d="M80 32q-14-8-32-6v52q18-2 32 6q14-8 32-6V26q-18-2-32 6Z" fill="#fff"/><path d="M80 32v52M58 40l12 2M58 52l12 2M90 42l12-2M90 54l12-2"/>',
    social: '<path d="M42 28h46v30H64L52 70V58H42Z" fill="#fff"/><path d="M96 42h22v28h-8v10L98 70H76v-4"/><path d="M54 43h.1M65 43h.1M76 43h.1" stroke-width="6"/>',
    sports: '<circle cx="80" cy="54" r="29" fill="#fff"/><path d="M80 25v58M51 54h58M60 33q12 21 0 42M100 33q-12 21 0 42"/>',
    arts: '<path d="M66 72V32l36-8v40"/><circle cx="57" cy="72" r="9" fill="#fff"/><circle cx="93" cy="64" r="9" fill="#fff"/><path d="M66 43l36-8"/>',
    community: '<path d="M46 52l34-26 34 26v32H46Z" fill="#fff"/><path d="M80 76C58 62 68 48 80 58c12-10 22 4 0 18Z"/>',
    other: '<path d="M80 22l9 20 22 2-16 15 5 22-20-12-20 12 5-22-16-15 22-2Z" fill="#fff"/>',
  };
  const artSvg = (category) =>
    `<svg viewBox="0 0 160 108" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="currentColor" opacity=".13"><circle cx="14" cy="92" r="34"/><circle cx="150" cy="12" r="28"/></g><g fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${ART[category]}</g></svg>`;
  // 主催者が載せた写真の代わり。部屋に人が集まっている様子を簡単な図形で表す
  const PHOTO = `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#f3c98b" d="M0 0h320v180H0z"/><path fill="#fbe9c6" d="M28 20h74v62H28zM122 20h74v62h-74zM216 20h74v62h-74z"/><path fill="#a8cfe0" d="M34 26h62v50H34zM128 26h62v50h-62zM222 26h62v50h-62z"/><path fill="#86b38b" d="M34 76q20-26 36-8t26 0v8zM128 76q18-20 34-6t28-6v12zM222 76q14-28 34-10t28 2v8z"/><g fill="#5b3a29"><circle cx="70" cy="92" r="15"/><circle cx="160" cy="88" r="15"/><circle cx="250" cy="93" r="15"/></g><path fill="#c8553d" d="M42 150q0-42 28-42t28 42z"/><path fill="#2f6f73" d="M132 150q0-46 28-46t28 46z"/><path fill="#e0a030" d="M222 150q0-42 28-42t28 42z"/><path fill="#8a5a3b" d="M0 138h320v42H0z"/><path fill="#a87350" d="M0 138h320v7H0z"/><path fill="#e9edf0" d="M52 116h38l4 26H48zM232 116h38l4 26h-46z"/><path fill="#fff" d="M148 126h22v16h-22z"/></svg>`;

  const fillArt = (el, category, hasPhoto, title) => {
    el.className = `art ${hasPhoto ? "" : category}`;
    el.innerHTML = hasPhoto ? PHOTO : artSvg(category);
    if (hasPhoto) {
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", `${title}の画像`);
    }
  };

  const createCard = (event) => {
    const canceled = event.status === "canceled";
    const li = document.createElement("li");
    li.className = `card${canceled ? "" : " linked"}`;
    const art = document.createElement("div");
    // 開催中止になると画像は消えるため、必ず絵柄にする
    fillArt(art, event.category, event.hasPhoto && !canceled, event.title);
    const body = document.createElement("div");
    body.className = "card-body";
    const title = canceled
      ? event.title
      : `<a href="event.html?state=${event.detail || event.status}&image=${event.hasPhoto ? 1 : 0}">${event.title}</a>`;
    body.innerHTML = `
      <p class="row"><span class="badge ${event.status}">${STATUS[event.status]}</span><span class="tag ${event.category}">${CATEGORIES[event.category]}</span></p>
      <h2>${title}</h2>
      <p class="meta">${event.when}<br><span class="muted">${event.place}</span></p>
      <p class="count">申込 <strong>${event.count}</strong> / ${event.capacity}人</p>`;
    if (canceled && event.removable) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn";
      button.textContent = "お気に入りから外す";
      button.dataset.go = `${file}?tab=favorites&notice=unfavorited`;
      body.append(button);
    }
    li.append(art, body);
    return li;
  };

  const createPager = (el, current, total, hrefFor) => {
    if (total <= 1) return;
    el.className = "pager";
    el.setAttribute("aria-label", el.dataset.label || "ページ移動");
    if (current > 1) el.append(link("前へ", hrefFor(current - 1)));
    const now = document.createElement("span");
    now.textContent = `${current} / ${total} ページ`;
    el.append(now);
    if (current < total) el.append(link("次へ", hrefFor(current + 1)));
  };
  const link = (text, href) => {
    const a = document.createElement("a");
    a.className = "btn";
    a.href = href;
    a.textContent = text;
    return a;
  };

  // ---- 共通のヘッダー ----
  const renderHeader = () => {
    const header = document.createElement("header");
    header.className = "site-header";
    const account =
      view.as === "guest"
        ? '<a href="login.html">ログイン</a><a href="signup.html">登録</a>'
        : `<a href="mypage.html">マイページ</a><span class="nav-name">${NAMES[view.as]}</span><button type="button" data-logout>ログアウト</button>`;
    header.innerHTML = `
      <div class="wrap">
        <a class="brand" href="index.html">つどいば</a>
        <button type="button" class="menu-button" aria-expanded="false" aria-controls="site-nav">メニュー</button>
        <nav class="site-nav" id="site-nav" aria-label="メニュー">
          <a class="nav-post" href="event-new.html">イベントを投稿</a>${account}
        </nav>
      </div>`;
    document.body.prepend(header);
    const button = header.querySelector(".menu-button");
    button.addEventListener("click", () => {
      const isOpen = header.querySelector(".site-nav").classList.toggle("is-open");
      button.setAttribute("aria-expanded", String(isOpen));
    });
    header.querySelector("[data-logout]")?.addEventListener("click", () => {
      location.href = "index.html?as=guest";
    });
  };

  // ---- 確認用バー ----
  const renderBar = () => {
    const bar = document.createElement("details");
    bar.className = "mock-bar";
    bar.innerHTML = '<summary>モックの確認用（アプリの一部ではありません）</summary><div class="controls"></div>';
    // 狭い画面では画面を隠しすぎないよう、閉じた状態から始める
    bar.open = matchMedia("(min-width: 640px)").matches;
    const controls = bar.querySelector(".controls");
    for (const item of [{ name: "as", label: "見ている人", options: ROLES }, ...switches]) {
      const label = document.createElement("label");
      label.textContent = item.label;
      const select = document.createElement("select");
      select.id = `mock-${item.name}`;
      for (const [value, text] of item.options) select.add(new Option(text, value));
      select.value = view[item.name];
      select.addEventListener("change", () => {
        const next = new URLSearchParams(location.search);
        next.delete("notice");
        next.delete("page");
        next.set(item.name, select.value);
        location.search = next;
      });
      label.append(select);
      controls.append(label);
    }
    // 設計書の画面を直接開く。権限のない人では移されてしまうため、見られる人に切り替える
    const jump = document.createElement("label");
    jump.textContent = "画面を開く";
    const screens = document.createElement("select");
    screens.id = "mock-screen";
    screens.add(new Option("選んでください", ""));
    for (const [text, href, roles] of SCREENS) {
      const role = !roles || roles.includes(view.as) ? view.as : roles[0];
      screens.add(new Option(text, withRole(href, role)));
    }
    screens.addEventListener("change", () => {
      if (screens.value) location.href = screens.value;
    });
    jump.append(screens);
    controls.append(jump);
    if (page.note) {
      const note = document.createElement("span");
      note.textContent = page.note;
      controls.append(note);
    }
    document.body.append(bar);
  };

  // ---- 表示の出し分け。例：data-show="as=attendee state=open,full"（空白は「かつ」、カンマは「または」） ----
  const applyShow = () => {
    for (const el of document.querySelectorAll("[data-show]")) {
      el.hidden = !el.dataset.show.split(" ").every((condition) => {
        const [name, values] = condition.split("=");
        return values.split(",").includes(view[name]);
      });
    }
  };

  // ---- 結果のお知らせ ----
  const NOTICES = {
    registered: "申し込みました",
    unregistered: "申込を取り消しました",
    commented: "コメントを投稿しました",
    uncommented: "コメントを削除しました",
    created: "イベントを投稿しました",
    updated: "イベントを保存しました",
    deleted: "イベントを削除しました",
    unfavorited: "お気に入りから外しました",
    fullerror: ["満員のため申し込めませんでした"],
  };
  const renderNotice = () => {
    const notice = Object.hasOwn(NOTICES, params.get("notice") || "") && NOTICES[params.get("notice")];
    if (!notice) return;
    const isError = Array.isArray(notice);
    const el = document.createElement("p");
    el.className = `notice${isError ? " bad" : ""}`;
    el.setAttribute("role", isError ? "alert" : "status");
    document.querySelector("main").prepend(el);
    el.textContent = isError ? notice[0] : notice;
  };

  // ---- 入力欄 ----
  const countText = (value) => [...value.replaceAll("\r\n", "\n").trim()].length;
  const setupCounters = () => {
    for (const input of document.querySelectorAll("[data-max]")) {
      const counter = document.createElement("p");
      counter.className = "counter";
      const max = Number(input.dataset.max);
      const update = () => {
        const length = countText(input.value);
        counter.textContent = `${length.toLocaleString()} / ${max.toLocaleString()}文字`;
        counter.classList.toggle("over", length > max);
      };
      input.addEventListener("input", update);
      update();
      // エラーの文言を欄のすぐ下に置くため、文字数はその次にする
      (document.getElementById(`${input.id}-error`) || input).after(counter);
    }
  };
  // エラーの文言を欄のすぐ下に出し、読み上げでも結び付ける
  const showError = (input, message) => {
    const id = `${input.id}-error`;
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement("p");
      el.id = id;
      el.className = "error";
      input.after(el);
      const described = input.getAttribute("aria-describedby");
      input.setAttribute("aria-describedby", described ? `${described} ${id}` : id);
    }
    el.textContent = message;
    input.setAttribute("aria-invalid", "true");
  };

  const clearErrors = () => {
    for (const input of document.querySelectorAll('[aria-invalid="true"]')) {
      input.removeAttribute("aria-invalid");
      document.getElementById(`${input.id}-error`)?.remove();
      const rest = (input.getAttribute("aria-describedby") || "").replace(`${input.id}-error`, "").trim();
      if (rest) input.setAttribute("aria-describedby", rest);
      else input.removeAttribute("aria-describedby");
    }
  };
  // 送信のまね。空の必須項目だけを調べ、あれば最初のエラーの欄に移動する
  const setupForm = (form, messages, href, role) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      clearErrors();
      const empty = Object.keys(messages).map((id) => document.getElementById(id)).filter((el) => !el.value.trim());
      for (const input of empty) showError(input, messages[input.id]);
      if (empty.length > 0) {
        empty[0].focus();
        return;
      }
      const button = form.querySelector('[type="submit"]');
      button.dataset.go = href;
      if (role) button.dataset.role = role;
      go(button);
    });
  };

  // ---- 送信と確認の表示 ----
  const go = (button) => {
    button.disabled = true;
    button.textContent = "送信中…";
    setTimeout(() => {
      location.href = withRole(button.dataset.go, button.dataset.role);
    }, 700);
  };
  document.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.confirm) document.getElementById(button.dataset.confirm).showModal();
    else if ("close" in button.dataset) button.closest("dialog").close();
    else if ("needsLogin" in button.dataset && view.as === "guest") location.href = loginUrl();
    else if (button.dataset.go && button.type === "button") go(button);
    else if ("toggle" in button.dataset) {
      const isOn = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", String(isOn));
      const count = button.querySelector("[data-count]");
      if (count) count.textContent = Number(count.textContent) + (isOn ? 1 : -1);
    }
  });

  window.MOCK = { params, view, file, createCard, createPager, fillArt, showError, setupForm, countText, go, isLocal, withRole, STATUS, CATEGORIES };

  // ---- 組み立て ----
  renderHeader();
  if (page.render) page.render(window.MOCK);
  applyShow();
  renderNotice();
  setupCounters();
  renderBar();
  for (const a of document.querySelectorAll("a[data-login]")) a.href = loginUrl();
  for (const a of document.querySelectorAll("a[href]")) {
    const href = a.getAttribute("href");
    if (isLocal(href)) a.href = withRole(href);
  }
  // 入力エラーがあれば、最初のエラーの欄に移動する
  [...document.querySelectorAll('[aria-invalid="true"]')].find((el) => el.offsetParent)?.focus();
})();
