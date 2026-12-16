export const cats = {
    workflow: "ワークフロー作成",
    troubleshooting: "運用・障害対応",
    "custom-actions": "アクション作成",
    enterprise: "企業向け管理",
    security: "安全性・最適化",
  },
  levels = {
    beginner: "初級",
    intermediate: "中級",
    advanced: "上級",
    exam: "本番想定",
  },
  types = { single: "単一選択", multiple: "複数選択", boolean: "正誤" };
export const score = (q, a) =>
  a.length === q.correctAnswers.length &&
  q.correctAnswers.every((x) => a.includes(x));
export function shuffle(items) {
  let a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function exam(all, n) {
  let groups = Object.keys(cats).map((c, i) => ({
    a: shuffle(
      all.filter(
        (q) => q.category === c && q.verificationStatus === "verified",
      ),
    ),
    w: [24, 18, 18, 25, 15][i],
    cap: Math.floor(n * [0.25, 0.2, 0.2, 0.25, 0.15][i]),
    used: 0,
  }));
  let out = [];
  while (out.length < n) {
    let available = groups.filter((x) => x.a.length),
      under = available.filter((x) => x.used < x.cap);
    let g = (under.length ? under : available).sort(
      (a, b) => (b.w - a.w) * (out.length + 1) - 100 * (b.used - a.used),
    )[0];
    if (!g) break;
    out.push(g.a.pop());
    g.used++;
  }
  return shuffle(out);
}
export const filter = (all, f) =>
  all.filter((q) =>
    Object.entries(f).every(
      ([k, v]) => !v || (k === "tags" ? q.tags.includes(v) : q[k] === v),
    ),
  );
export const rate = (a) =>
  a.length ? Math.round((100 * a.filter((x) => x.ok).length) / a.length) : 0;
export const due = (a, t = Date.now()) =>
  a.length &&
  t - a.at(-1).t >=
    (a.at(-1).ok
      ? 86400000 *
        2 **
          Math.min(
            5,
            a.toReversed().findIndex((x) => !x.ok) < 0
              ? a.length - 1
              : a.toReversed().findIndex((x) => !x.ok) - 1,
          )
      : 0);
export const empty = () => ({
  version: 2,
  history: [],
  stars: [],
  results: [],
  seconds: 0,
  theme: "auto",
  goal: 85,
  session: null,
  repo: "",
});
export function parse(raw, bank) {
  let d = JSON.parse(raw);
  if (d.version === 1 && Array.isArray(d.history))
    d = { ...empty(), ...d, version: 2 };
  function check(x) {
    if (!x) throw Error("保存形式が不正です");
  }
  const num = (x) => Number.isSafeInteger(x) && x >= 0,
    ids = (a) =>
      Array.isArray(a) &&
      new Set(a).size === a.length &&
      a.every((x) => typeof x === "string" && /^GH200-[\w-]+$/.test(x)),
    time = (x) => num(x) && x <= Date.now() + 86400000;
  check(
    d.version === 2 &&
      ids(d.stars) &&
      num(d.seconds) &&
      num(d.goal) &&
      d.goal > 0 &&
      d.goal <= 100 &&
      ["auto", "dark", "light"].includes(d.theme) &&
      typeof d.repo === "string" &&
      /^([\w.-]+\/[\w.-]+)?$/.test(d.repo),
  );
  check(
    Array.isArray(d.history) &&
      d.history.every(
        (h) => ids([h.id]) && typeof h.ok === "boolean" && time(h.t),
      ),
  );
  check(
    Array.isArray(d.results) &&
      d.results.every(
        (h) => time(h.t) && num(h.n) && h.n && num(h.right) && h.right <= h.n,
      ),
  );
  let s = d.session;
  if (s !== null) {
    check(
      s.answers &&
        s.order &&
        !Array.isArray(s.answers) &&
        !Array.isArray(s.order) &&
        (!s.end || !s.done.length) &&
        ids(s.ids) &&
        num(s.i) &&
        s.i < s.ids.length &&
        ids(s.flags) &&
        ids(s.done) &&
        [...s.flags, ...s.done].every((x) => s.ids.includes(x)) &&
        num(s.end) &&
        typeof s.finished === "boolean",
    );
    for (let id of s.ids) {
      let q = bank.get(id),
        a = s.answers[id],
        o = s.order[id];
      check(
        Array.isArray(a) &&
          Array.isArray(o) &&
          new Set(o).size === q.choices.length &&
          o.length === q.choices.length &&
          [...o, ...a].every((x) => q.choices.some((c) => c.id === x)) &&
          new Set(a).size === a.length &&
          a.length <= q.correctAnswers.length &&
          (!s.done.includes(id) || a.length === q.correctAnswers.length),
      );
    }
  }
  return d;
}
export function save(store, d) {
  store.setItem("gh200", JSON.stringify(d));
}
