import {
  cats,
  levels,
  types,
  shuffle,
  score,
  rate,
  exam,
  filter,
  due,
  empty,
  parse,
  save,
} from "./core.js";
const all = (
    await Promise.all(
      (await (await fetch("./data/manifest.json")).json()).map((c) =>
        fetch("./data/questions/" + c).then((r) => r.json()),
      ),
    )
  )
    .flat()
    .sort((a, b) => a.id.localeCompare(b.id)),
  bank = new Map(all.map((q) => [q.id, q]));
const main = document.querySelector("main"),
  nav = document.querySelector("nav");
function el(tag, ...children) {
  let x = document.createElement(tag);
  x.append(...children);
  return x;
}
function btn(name, fn, cls = "") {
  let b = el("button", name);
  b.onclick = fn;
  b.className = cls;
  return b;
}
const panel = (...a) => el("section", ...a),
  note = (x) => el("small", x),
  title = (x) => el("h2", x),
  add = (...a) => main.append(...a),
  grid = (...a) => {
    let x = el("div", ...a);
    x.className = "grid";
    return x;
  };
function link(name, url) {
  let a = el("a", name + " ↗ ");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}
function bar(n) {
  let p = el("progress");
  p.max = 100;
  p.value = n;
  return p;
}
function select(obj, v) {
  let x = el("select");
  for (let [k, t] of Object.entries(obj))
    x.add(new Option(t, k, false, k === v));
  return x;
}
function input(type, value) {
  let x = el("input");
  x.type = type;
  x.value = value;
  if (type === "number") x.min = 1;
  return x;
}
let d = empty(),
  locked = false;
try {
  let raw = localStorage.gh200;
  if (raw) d = parse(raw, bank);
} catch {
  locked = true;
  alert(
    "保存データを読み込めません。上書きを停止しました。設定からバックアップを取得できます。",
  );
}
function persist() {
  if (!locked)
    try {
      save(localStorage, d);
    } catch {
      locked = true;
      alert("保存できません。設定から書き出してください。");
    }
}
const day = (t) => new Date(t).toLocaleDateString("sv-SE"),
  hist = (id) => d.history.filter((x) => x.id === id);
const names = [
  "ホーム",
  "分野別学習",
  "ランダム学習",
  "模擬試験",
  "復習",
  "問題検索",
  "ブックマーク",
  "成績分析",
  "設定",
  "参考資料",
];
let page = 0;
function go(p) {
  page = p;
  window.scrollTo(0, 0);
  document.body.classList.toggle(
    "dark",
    d.theme === "dark" ||
      (d.theme === "auto" &&
        matchMedia("(prefers-color-scheme: dark)").matches),
  );
  nav.replaceChildren(
    ...names.map((n, i) => btn(n, () => go(i), i === p ? "active" : "")),
  );
  main.replaceChildren(el("h1", names[p] || ""));
  if (d.session?.end && !d.session.finished && p !== 10) {
    add(
      panel(
        "模試進行中 ",
        btn("再開", () => go(10)),
      ),
    );
    return;
  }
  if (d.session && p !== 10)
    add(
      btn(
        d.session.finished ? "結果を開く" : "続きから再開",
        () => go(10),
        "primary",
      ),
    );
  [
    dashboard,
    setup,
    setup,
    setup,
    review,
    search,
    search,
    analysis,
    settings,
    about,
    quiz,
  ][p]();
  persist();
}
function breakdown(rows) {
  return grid(
    ...[
      ["category", cats, "分野別正答率"],
      ["difficulty", levels, "難易度別正答率"],
    ].map(([k, obj, label]) => {
      let box = panel(title(label));
      for (let [key, n] of Object.entries(obj)) {
        let a = rows.filter((x) => bank.get(x.id)?.[k] === key);
        box.append(
          n +
            "　" +
            (a.length ? rate(a) + "% ・ " + a.length + "件" : "未回答"),
          bar(rate(a)),
        );
      }
      return box;
    }),
  );
}
function ranking() {
  return Object.entries(cats)
    .map(([k, n]) => [
      n,
      d.history.filter((x) => bank.get(x.id)?.category === k),
    ])
    .filter((x) => x[1].length)
    .sort((a, b) => rate(a[1]) - rate(b[1]));
}
function dashboard() {
  let h = d.history,
    n = new Set(h.filter((x) => bank.has(x.id)).map((x) => x.id)).size,
    r = h.filter((x) => x.ok).length,
    days = new Set(h.map((x) => day(x.t))),
    date = new Date(),
    streak = 0;
  if (!days.has(day(date))) date.setDate(date.getDate() - 1);
  while (days.has(day(date))) {
    streak++;
    date.setDate(date.getDate() - 1);
  }
  let hero = panel(
    note("GITHUB ACTIONS　 /　 学習進捗"),
    el(
      "h1",
      n +
        " / " +
        all.length +
        " 問　" +
        Math.floor((n / all.length) * 100) +
        "%",
    ),
    bar((n / all.length) * 100),
    "未回答 " + (all.length - n) + " 問　",
    btn("ランダムに5問 →", () => start(shuffle(all).slice(0, 5))),
    btn("復習する", () => go(4)),
  );
  hero.className = "hero";
  add(
    hero,
    grid(
      ...[
        ["累計正答率", rate(h) + "%"],
        ["正解 / 不正解", r + " / " + (h.length - r)],
        [
          "学習時間",
          Math.floor(d.seconds / 60) + "分" + (d.seconds % 60) + "秒",
        ],
        ["連続学習", streak + " 日"],
      ].map(([k, v]) => panel(note(k), el("strong", v))),
    ),
    breakdown(h),
    panel(
      title("重点分野 ・ " + (ranking()[0]?.[0] || "学習後に表示")),
      note("おすすめの復習"),
      ...priority().slice(0, 3).map(row),
    ),
    panel(
      title("最近の解答"),
      ...h
        .slice(-5)
        .reverse()
        .map((x) =>
          el(
            "div",
            day(x.t) +
              (x.ok ? " ○ " : " × ") +
              (bank.get(x.id)?.question || x.id),
          ),
        ),
    ),
  );
}
function setup() {
  let test = page === 3,
    box = panel(),
    fields = {},
    count = input("number", test ? 50 : 10),
    mins = input("number", 100),
    random = select({ yes: "ランダム", no: "順番" }, page === 1 ? "no" : "yes"),
    mix = select({ yes: "シャッフル", no: "固定" }),
    info = note("");
  if (page === 1)
    for (let [k, label, obj] of [
      ["category", "分野", cats],
      ["subcategory", "トピック"],
      ["difficulty", "難易度", levels],
      ["type", "形式", types],
      ["tags", "タグ"],
    ]) {
      fields[k] = select({
        "": "すべて",
        ...(obj ||
          Object.fromEntries(
            [...new Set(all.flatMap((q) => q[k]))].sort().map((v) => [v, v]),
          )),
      });
      box.append(el("label", label, fields[k]));
    }
  let pool = () =>
    test
      ? all.filter((q) => q.verificationStatus === "verified")
      : filter(
          all,
          Object.fromEntries(
            Object.entries(fields).map(([k, x]) => [k, x.value]),
          ),
        );
  let update = () =>
    (info.textContent =
      "対象 " +
      pool().length +
      " 問 ・ 出題 " +
      Math.min(pool().length, +count.value) +
      " 問");
  box.oninput = update;
  if (test)
    box.append(
      "50問・100分は独自設定です。目標 " +
        d.goal +
        "% は公式換算スコアとは異なります。",
      el("label", "制限時間（分）", mins),
    );
  else box.append(el("label", "出題順", random), el("label", "選択肢", mix));
  box.append(
    el("label", "問題数", count),
    ...[5, 10, 20, 30, 50, 100, "全問"].map((n) =>
      btn(n, () => {
        count.value = n === "全問" ? pool().length : n;
        update();
      }),
    ),
    info,
    btn(
      "開始する",
      () => {
        if (
          !count.value ||
          !count.reportValidity() ||
          (test &&
            (!mins.value || !mins.reportValidity() || +mins.value > 10080))
        )
          return alert("問題数と時間（最大10080分）を確認してください");
        let a = pool();
        start(
          test
            ? exam(a, +count.value)
            : (random.value === "yes" ? shuffle(a) : a).slice(0, +count.value),
          test ? +mins.value : 0,
          mix.value === "yes",
        );
      },
      "primary",
    ),
  );
  update();
  add(box);
}
function start(a, m = 0, mix = true) {
  if (!a.length) return alert("対象問題がありません");
  if (
    d.session &&
    !d.session.finished &&
    !confirm("進行中の学習を置き換えますか？")
  )
    return;
  d.session = {
    ids: a.map((q) => q.id),
    answers: Object.fromEntries(a.map((q) => [q.id, []])),
    order: Object.fromEntries(
      a.map((q) => [
        q.id,
        (mix ? shuffle(q.choices) : q.choices).map((c) => c.id),
      ]),
    ),
    i: 0,
    end: m ? Date.now() + 60000 * m : 0,
    flags: [],
    done: [],
    finished: false,
  };
  go(10);
}
function toggle(a, id) {
  if (a.includes(id)) a.splice(a.indexOf(id), 1);
  else a.push(id);
  persist();
}
function result(id) {
  return { id, t: Date.now(), ok: score(bank.get(id), d.session.answers[id]) };
}
function finish(auto = false) {
  let s = d.session;
  if (s.finished) return;
  if (
    !auto &&
    !confirm(
      "未完了 " +
        s.ids.filter((id) =>
          s.end
            ? s.answers[id].length !== bank.get(id).correctAnswers.length
            : !s.done.includes(id),
        ).length +
        " 問。終了しますか？",
    )
  )
    return;
  if (s.end) {
    let a = s.ids.map(result);
    d.history.push(...a);
    d.results.push({
      t: Date.now(),
      right: a.filter((x) => x.ok).length,
      n: a.length,
    });
  } else for (let id of s.ids) if (!s.done.includes(id)) s.answers[id] = [];
  s.finished = true;
  s.i = 0;
  go(10);
}
function quiz() {
  let s = d.session,
    id = s.ids[s.i],
    q = bank.get(id),
    a = s.answers[id],
    need = q.correctAnswers.length,
    shown = s.finished || s.done.includes(id),
    live = s.end && !s.finished;
  let move = (i) => {
    s.i = i;
    go(10);
  };
  if (s.finished) {
    let rows = s.ids.map(result);
    add(
      panel(
        title(
          "結果 " +
            rate(rows) +
            "%　" +
            rows.filter((x) => x.ok).length +
            "/" +
            rows.length +
            " 問",
        ),
        note("未回答を含む ・ 目標 " + d.goal + "%"),
        breakdown(rows),
        btn("ホームへ戻る", () => {
          d.session = null;
          go(0);
        }),
      ),
    );
  }
  if (live) add(el("time", clock()));
  let menu = el(
    "details",
    el(
      "summary",
      "問題一覧　未回答・選択不足 " +
        s.ids.filter(
          (k) => s.answers[k].length !== bank.get(k).correctAnswers.length,
        ).length +
        "　旗 " +
        s.flags.length,
    ),
  );
  s.ids.forEach((k, i) =>
    menu.append(
      btn(
        i +
          1 +
          (s.flags.includes(k) ? "⚑" : "") +
          (s.finished
            ? result(k).ok
              ? "○"
              : "×"
            : s.answers[k].length === bank.get(k).correctAnswers.length
              ? "済"
              : "未"),
        () => move(i),
      ),
    ),
  );
  add(menu, bar(((s.i + 1) / s.ids.length) * 100));
  let box = panel(
    note(
      s.i +
        1 +
        " / " +
        s.ids.length +
        " ・ " +
        cats[q.category] +
        " ・ " +
        levels[q.difficulty] +
        " ・ " +
        q.id +
        (q.verificationStatus === "verified" ? "" : " 未検証"),
    ),
    title(q.question),
  );
  if (q.code) {
    let pre = el("pre");
    for (let l of q.code.split("\n")) {
      let i = l.indexOf(":") + 1;
      pre.append(el("span", l.slice(0, i)), l.slice(i) + "\n");
    }
    box.append(pre);
  }
  box.append(note(types[q.type] + " ・ " + need + " 個選択"));
  let buttons = [];
  function mark() {
    buttons.forEach((b, i) => {
      let on = a.includes(s.order[id][i]);
      b.className = "option" + (on ? " chosen" : "");
      b.setAttribute("aria-pressed", on);
      b.firstChild.textContent = on ? "☑ " : "□ ";
    });
    persist();
  }
  for (let k of s.order[id]) {
    let c = q.choices.find((x) => x.id === k),
      b = btn("", () => {
        if (live && Date.now() >= s.end) return finish(true);
        if (need === 1 && a[0] !== k) a.splice(0);
        if (a.includes(k) || a.length < need) toggle(a, k);
        mark();
        menu.querySelectorAll("button")[s.i].textContent =
          s.i +
          1 +
          (s.flags.includes(id) ? "⚑" : "") +
          (a.length === need ? "済" : "未");
        menu.querySelector("summary").textContent =
          "問題一覧　未回答・選択不足 " +
          s.ids.filter(
            (j) => s.answers[j].length !== bank.get(j).correctAnswers.length,
          ).length +
          "　旗 " +
          s.flags.length;
      });
    b.replaceChildren(el("span"), c.text);
    b.disabled = shown;
    buttons.push(b);
    box.append(b);
    if (shown)
      box.append(
        note(
          (q.correctAnswers.includes(k) ? "○ 正解　" : "× 誤り　") +
            c.explanation,
        ),
      );
  }
  mark();
  if (!shown && !live)
    box.append(
      btn(
        "採点する",
        () => {
          if (a.length !== need) return alert(need + " 個選択してください");
          s.done.push(id);
          d.history.push(result(id));
          go(10);
        },
        "primary",
      ),
    );
  if (shown) {
    box.append(
      title(!a.length ? "未回答" : score(q, a) ? "正解！" : "不正解"),
      el("p", "解説　" + q.explanation),
      ...q.references.map((r) => link(r.title, r.url)),
    );
    if (!s.finished)
      box.append(
        btn("解き直す", () => {
          s.answers[id] = [];
          toggle(s.done, id);
          go(10);
        }),
      );
  }
  if (s.i) box.append(btn("前へ", () => move(s.i - 1)));
  if (s.i < s.ids.length - 1)
    box.append(
      btn(shown || live ? "次へ" : "スキップ", () => move(s.i + 1), "primary"),
    );
  if (!s.finished) box.append(btn("終了", () => finish()));
  box.append(
    el("hr"),
    btn(d.stars.includes(id) ? "★ 保存済み" : "☆ ブックマーク", () => {
      toggle(d.stars, id);
      go(10);
    }),
    btn(s.flags.includes(id) ? "⚑ 解除" : "⚐ 見直す", () => {
      toggle(s.flags, id);
      go(10);
    }),
    btn("IDコピー", () => navigator.clipboard.writeText(id)),
    btn("問題文コピー", () =>
      navigator.clipboard.writeText(q.question + (q.code || "")),
    ),
  );
  let repo =
    d.repo ||
    (location.hostname.endsWith(".github.io")
      ? location.hostname.split(".")[0] + "/" + location.pathname.split("/")[1]
      : "");
  box.append(
    repo
      ? link(
          "誤りを報告",
          "https://github.com/" +
            repo +
            "/issues/new?" +
            new URLSearchParams({
              title: "[問題] " + id,
              body: "問題ID " + id + "\n誤りの内容\n\n修正案と根拠URL\n",
            }),
        )
      : note("報告先は設定で指定できます"),
  );
  add(box);
}
function row(q) {
  return btn(q.id + "　" + q.question, () => start([q]), "option");
}
function priority() {
  return all
    .filter((q) => due(hist(q.id)))
    .sort((a, b) => rate(hist(a.id)) - rate(hist(b.id)));
}
function review() {
  let mode = select(
      Object.fromEntries(
        [
          "復習期限順（低正答率優先）",
          "過去の誤答",
          "直近の誤答",
          "未回答",
          "正答率50%未満",
          "誤答2回以上",
          "保存済み",
          "7日以上経過",
          "分野すべて",
        ].map((x, i) => [i, x]),
      ),
    ),
    cat = select({ "": "全分野", ...cats }),
    list = panel();
  function update() {
    let a = filter(+mode.value ? all : priority(), {
      category: cat.value,
    }).filter((q) => {
      let h = hist(q.id);
      return [
        true,
        h.some((x) => !x.ok),
        h.at(-1)?.ok === false,
        !h.length,
        h.length && rate(h) < 50,
        h.filter((x) => !x.ok).length >= 2,
        d.stars.includes(q.id),
        Date.now() - h.at(-1)?.t >= 604800000,
        true,
      ][mode.value];
    });
    list.replaceChildren(
      btn(a.length + "問を復習", () => start(a), "primary"),
      ...a.map(row),
    );
  }
  mode.onchange = cat.onchange = update;
  update();
  add(mode, cat, list);
}
function search() {
  let field = input("search", ""),
    list = panel();
  field.placeholder = "OIDC、問題ID など";
  function update() {
    let a = all.filter(
      (q) =>
        (page === 5 || d.stars.includes(q.id)) &&
        (JSON.stringify(q) + cats[q.category])
          .toLowerCase()
          .includes(field.value.toLowerCase()),
    );
    list.replaceChildren(note(a.length + " 件"), ...a.map(row));
  }
  field.oninput = update;
  update();
  add(el("label", "キーワード", field), list);
}
function analysis() {
  let days = panel(title("日別解答数・正答率・累計進捗")),
    seen = new Set();
  for (let [date, a] of Object.entries(
    Object.groupBy(d.history, (h) => day(h.t)),
  )) {
    a.forEach((x) => seen.add(x.id));
    days.append(
      date + "　" + a.length + "問　" + rate(a) + "%　累計 " + seen.size + "問",
      bar(rate(a)),
    );
  }
  let tests = panel(title("模試の推移"));
  for (let x of d.results) {
    let p = Math.round((100 * x.right) / x.n);
    tests.append(
      day(x.t) + "　" + x.right + "/" + x.n + "　" + p + "%",
      bar(p),
    );
  }
  add(
    breakdown(d.history),
    days,
    tests,
    panel(
      title("苦手分野"),
      ...ranking().map(([n, h]) => el("p", n + "　" + rate(h) + "%")),
    ),
    panel(
      title("誤答回数 上位10問"),
      ...all
        .map((q) => [q, hist(q.id).filter((x) => !x.ok).length])
        .filter((x) => x[1])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .flatMap(([q, n]) => [note(n + "回"), row(q)]),
    ),
  );
}
function settings() {
  let theme = select(
      { auto: "端末に合わせる", dark: "ダーク", light: "ライト" },
      d.theme,
    ),
    goal = input("number", d.goal),
    repo = input("text", d.repo),
    file = input("file", "");
  goal.max = 100;
  repo.placeholder = "owner/repo";
  theme.onchange = () => {
    d.theme = theme.value;
    go(8);
  };
  file.onchange = async () => {
    try {
      let data = parse(await file.files[0].text(), bank);
      if (confirm("現在の学習データを置き換えますか？")) {
        locked = false;
        d = data;
        go(0);
      }
    } catch {
      alert("無効なデータです");
    }
  };
  add(
    panel(
      el("label", "テーマ", theme),
      el("label", "目標正答率 %", goal),
      el("label", "Issues 報告先", repo),
      btn("保存", () => {
        try {
          d = parse(
            JSON.stringify({ ...d, goal: +goal.value, repo: repo.value }),
            bank,
          );
          go(0);
        } catch {
          alert("目標は1〜100、報告先は owner/repo 形式で入力してください");
        }
      }),
    ),
    panel(
      title("学習データ"),
      btn("JSONを書き出す", () => {
        let a = el("a");
        a.href = URL.createObjectURL(
          new Blob([(locked && localStorage.gh200) || JSON.stringify(d)]),
        );
        a.download = "gh200.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }),
      el("label", "読み込み", file),
    ),
  );
}
function about() {
  add(
    panel(
      "非公式の学習支援ツールです。GitHubおよびMicrosoftの公式試験サービスではありません。公開資料に基づく独自問題で、実際の試験問題は含みません。合格を保証しません。",
      el("hr"),
      link(
        "試験ガイド",
        "https://learn.microsoft.com/ja-jp/credentials/certifications/resources/study-guides/gh-200",
      ),
      link("GitHub Docs", "https://docs.github.com/ja/actions"),
      link("Skills", "https://skills.github.com/"),
    ),
  );
}
function clock() {
  let t = Math.max(0, Math.ceil((d.session.end - Date.now()) / 1000));
  return "残り " + Math.floor(t / 60) + "分 " + (t % 60) + "秒";
}
function tick() {
  let s = d.session;
  if (!s || s.finished) return;
  if (s.end && Date.now() >= s.end) {
    finish(true);
    return;
  }
  let timer = document.querySelector("time");
  if (timer) timer.textContent = clock();
}
setInterval(() => {
  tick();
  if (page === 10 && !document.hidden && !d.session.finished) {
    d.seconds++;
    if (d.seconds % 10 === 0) persist();
  }
}, 1000);
window.addEventListener("pagehide", persist);
document.addEventListener("visibilitychange", tick);
matchMedia("(prefers-color-scheme: dark)").onchange = () => {
  if (d.theme === "auto")
    document.body.classList.toggle(
      "dark",
      matchMedia("(prefers-color-scheme: dark)").matches,
    );
};
go(d.session?.end && !d.session.finished ? 10 : 0);
tick();
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").then((r) => {
    function notify() {
      if (r.waiting && navigator.serviceWorker.controller)
        document
          .querySelector("header")
          .append(btn("更新する", () => r.waiting.postMessage("update")));
    }
    notify();
    r.onupdatefound = () => {
      r.installing.onstatechange = notify;
    };
  });
  let controlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.oncontrollerchange = () => {
    if (controlled) location.reload();
    controlled = true;
  };
}
