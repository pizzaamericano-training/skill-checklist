import { T } from "./i18n.js";
import { store, DEMO, today, newCode } from "./store.js";

const $app = document.getElementById("app");
const $nav = document.getElementById("nav");
const $auth = document.getElementById("authBtn");
const $lang = document.getElementById("langBtn");

let lang = (() => { try { return localStorage.getItem("lang") || "zh"; } catch { return "zh"; } })();
let me = { role: "loading" };
let cats = [], lessons = [];
let contentOn = false, viewUnsub = null;

const t = (k, ...a) => { const v = T[lang][k] ?? T.zh[k]; return typeof v === "function" ? v(...a) : v; };
const isAdmin = () => me.role === "admin";
const canTrain = () => me.role === "admin" || me.role === "trainer";
const canView = () => ["admin", "trainer", "viewer"].includes(me.role);
const f = (o, k) => { const v = o?.[lang]?.[k]; return (Array.isArray(v) ? v.length : v) ? v : o?.zh?.[k]; }; // 英文沒填就顯示中文
const catName = (c) => (lang === "en" && c?.en) || c?.zh || "";

// ── 小工具 ──
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
const set = (...kids) => $app.replaceChildren(...kids.flat(Infinity).filter((k) => k instanceof Node));
const bar = (p) => h("div", { class: "bar" }, h("i", { style: `width:${p}%` }));
const sortBy = (a, k = "order") => [...a].sort((x, y) => (x[k] ?? 999) - (y[k] ?? 999));
const visibleCats = () => sortBy(cats);
const lessonsOf = (cid, all = isAdmin()) => sortBy(lessons.filter((l) => l.cat === cid && (all || l.active !== false)));
const trackLessons = () => { const ids = new Set(cats.map((c) => c.id)); return lessons.filter((l) => l.active !== false && ids.has(l.cat)); };
const pct = (s) => {
  const ls = trackLessons(); const done = ls.filter((l) => s.checks?.[l.id]).length;
  return { done, total: ls.length, p: ls.length ? Math.round((done / ls.length) * 100) : 0 };
};

// ── 對話框（不用 alert/confirm） ──
function ask(msg, okText = t("yes"), cancel = true) {
  const d = document.getElementById("askDlg");
  d.querySelector("p").textContent = msg;
  const ok = d.querySelector("[data-yes]"), no = d.querySelector("[data-no]");
  ok.textContent = okText; no.textContent = t("cancel"); no.hidden = !cancel;
  return new Promise((res) => {
    ok.onclick = () => { d.close(); res(true); };
    no.onclick = () => { d.close(); res(false); };
    d.oncancel = () => res(false);
    d.showModal();
  });
}
const notify = (msg) => ask(msg, t("yes"), false);
const fail = (e) => notify(t("saveFail") + (e?.message || e));

function formDlg(title, fields) {
  const d = document.getElementById("formDlg");
  const form = h("form", { class: "stack" }, h("h3", {}, title),
    fields.map((fd) => h("label", { class: "field" }, h("span", {}, fd.label),
      fd.type === "select"
        ? h("select", { name: fd.name }, fd.options.map(([v, l]) => h("option", { value: v, selected: v === fd.value }, l)))
        : h("input", { name: fd.name, value: fd.value ?? "", type: fd.type || "text", required: fd.required }))),
    h("div", { class: "row end" }, h("button", { type: "button", "data-c": true }, t("cancel")), h("button", { class: "primary" }, t("save"))));
  d.replaceChildren(form);
  return new Promise((res) => {
    form.querySelector("[data-c]").onclick = () => { d.close(); res(null); };
    form.onsubmit = (e) => { e.preventDefault(); const o = Object.fromEntries(new FormData(form)); d.close(); res(o); };
    d.oncancel = () => res(null);
    d.showModal();
  });
}

// ── 頁首 ──
function header() {
  document.documentElement.lang = lang === "en" ? "en" : "zh-Hant";
  document.title = t("app");
  document.getElementById("title").textContent = t("app");
  $lang.textContent = t("lang");
  $auth.textContent = me.role === "admin" ? t("logout") : t("adminLogin");
  $auth.hidden = DEMO || (me.role !== "admin" && me.role !== "none");
  const tabs = canView() ? [["#/", t("progress")], ["#/learn", t("learn")], ...(isAdmin() ? [["#/admin", t("admin")]] : [])] : [];
  const cur = location.hash.startsWith("#/learn") || location.hash.startsWith("#/l/") || location.hash.startsWith("#/edit") || location.hash.startsWith("#/new") ? "#/learn" : location.hash.startsWith("#/admin") ? "#/admin" : "#/";
  $nav.replaceChildren(...tabs.map(([href, l]) => h("a", { href, class: href === cur ? "on" : "" }, l)),
    canView() ? h("span", { class: "who" }, `${me.name || ""}・${t(me.role === "admin" ? "roleAdmin" : me.role === "trainer" ? "roleTrainer" : "roleViewer")}`) : null);
  $nav.hidden = !canView();
}
$lang.onclick = () => { lang = lang === "zh" ? "en" : "zh"; try { localStorage.setItem("lang", lang); } catch {} route(); };
$auth.onclick = () => {
  if (me.role === "admin") store.logout();
  else store.loginAdmin().catch((e) => { if (e?.code !== "auth/popup-closed-by-user" && e?.code !== "auth/cancelled-popup-request") notify(t("loginFail") + (e?.message || e)); });
};

store.onRole((r) => {
  me = r;
  if (canView() && !contentOn) {
    contentOn = true;
    store.watchCol("cats", (c) => { cats = c; if (!/^#\/(edit|new)/.test(location.hash) || !$app.querySelector("form")) route(); });
    store.watchCol("lessons", (l) => { lessons = l; if (!/^#\/(edit|new)/.test(location.hash) || !$app.querySelector("form")) route(); });
  }
  route();
});
window.addEventListener("hashchange", route);

function route() {
  header();
  if (viewUnsub) { viewUnsub(); viewUnsub = null; }
  if (me.role === "loading") return set(h("p", { class: "muted" }, t("loading")));
  if (!canView()) {
    const msg = me.reason === "badLink" ? t("badLink") : me.reason === "notAdmin" ? t("notAdmin") + " " + t("noAccess") : t("noAccess");
    return set(h("div", { class: "card center" }, h("p", {}, msg)));
  }
  const hs = location.hash;
  let m;
  if ((m = hs.match(/^#\/s\/(.+)$/))) return showStaff(decodeURIComponent(m[1]));
  if (hs === "#/learn") return showLearn();
  if ((m = hs.match(/^#\/l\/(.+)$/))) return showLesson(decodeURIComponent(m[1]));
  if (isAdmin() && (m = hs.match(/^#\/edit\/(.+)$/))) return showEdit(decodeURIComponent(m[1]));
  if (isAdmin() && (m = hs.match(/^#\/new\/(.+)$/))) return showEdit(null, decodeURIComponent(m[1]));
  if (isAdmin() && hs === "#/admin") return showAdmin();
  return showList();
}

function loading() {
  set(h("p", { class: "muted" }, t("loading")));
  const tm = setTimeout(() => set(h("p", { class: "muted" }, t("slow"))), 10000);
  return () => clearTimeout(tm);
}

// ── 員工進度列表 ──
function showList() {
  const stop = loading();
  viewUnsub = store.watchCol("staff", (list) => {
    stop();
    list.sort((a, b) => (b.startDate || "").localeCompare(a.startDate || ""));
    const add = isAdmin() && h("form", { class: "card add", onsubmit: async (e) => {
      e.preventDefault();
      const fm = e.target, name = fm.name.value.trim();
      if (!name) return;
      try { const id = await store.add("staff", { name, startDate: fm.date.value || today(), createdAt: Date.now(), checks: {}, signs: {} }); location.hash = `#/s/${id}`; } catch (err) { fail(err); }
    } }, h("b", {}, t("addStaff")), h("input", { name: "name", placeholder: t("name"), required: true, maxlength: 20 }),
      h("input", { name: "date", type: "date", value: today() }), h("button", { class: "primary" }, t("add")));
    set(add, list.length ? list.map((s) => {
      const { done, total, p } = pct(s);
      return h("a", { class: "card staff", href: `#/s/${encodeURIComponent(s.id)}` },
        h("div", { class: "row" }, h("b", {}, s.name), h("span", { class: "muted small" }, `${t("started")} ${s.startDate || "-"}`)),
        bar(p), h("div", { class: "row small" }, h("span", {}, `${done} / ${total} ${t("items")}`), h("span", { class: p === 100 ? "ok" : "" }, p === 100 ? t("done") : `${p}%`)));
    }) : h("p", { class: "muted" }, t("noStaff")));
  }, (e) => { stop(); set(h("p", {}, e.message)); });
}

// ── 員工頁 ──
function showStaff(id) {
  const stop = loading();
  viewUnsub = store.watchDoc(`staff/${id}`, (s) => {
    stop();
    if (!s) return set(h("p", {}, t("notFound")), h("a", { href: "#/" }, t("back")));
    const { done, total, p } = pct(s);
    const ed = canTrain();
    const upd = (obj) => store.upd(`staff/${id}`, obj).catch(fail);
    const trainer = ed
      ? h("input", { class: "inline", value: s.trainer || "", placeholder: t("unset"), maxlength: 20, onchange: (e) => upd({ trainer: e.target.value.trim() }) })
      : h("span", {}, s.trainer || t("unset"));
    const groups = visibleCats().map((c) => {
      const ls = lessonsOf(c.id, false);
      if (!ls.length) return null;
      const gDone = ls.filter((l) => s.checks?.[l.id]).length;
      const sign = s.signs?.[c.id] || {};
      const box = (who, title) => h("div", { class: "sig" }, h("div", { class: "muted small" }, title),
        sign[who] ? h("img", { src: sign[who], alt: title }) : h("div", { class: "sig-empty" }, t("notSigned")),
        ed && h("button", { type: "button", onclick: () => openSign(title, (url) => upd({ [`signs.${c.id}.${who}`]: url, [`signs.${c.id}.date`]: today() })) }, sign[who] ? t("resign") : t("sign")),
        ed && sign[who] && h("button", { type: "button", class: "link", onclick: async () => { if (await ask(t("confirmClear", title))) upd({ [`signs.${c.id}.${who}`]: null }); } }, t("clear")));
      return h("section", { class: "card" },
        h("div", { class: "row" }, h("h3", {}, catName(c)), h("span", { class: gDone === ls.length ? "ok small" : "muted small" }, `${gDone}/${ls.length}`)),
        ls.map((l) => {
          const ck = s.checks?.[l.id];
          return h("div", { class: "item" + (ck ? " done" : "") },
            h("input", { type: "checkbox", checked: !!ck, disabled: !ed, "aria-label": f(l, "title"),
              onchange: (e) => upd({ [`checks.${l.id}`]: e.target.checked ? { d: today() } : null }) }),
            h("a", { href: `#/l/${encodeURIComponent(l.id)}` }, f(l, "title")),
            ck ? h("small", {}, ck.d) : null);
        }),
        h("div", { class: "muted small sigtitle" }, t("signGroup")),
        h("div", { class: "sigs" }, box("staff", t("staffSign")), box("trainer", t("trainerSign"))),
        sign.date && h("div", { class: "muted small right" }, `${t("signDate")} ${sign.date}`));
    });
    set(h("a", { href: "#/", class: "back" }, t("back")),
      h("section", { class: "card" }, h("h2", {}, s.name),
        h("div", { class: "row small" }, h("span", {}, `${t("started")} ${s.startDate || "-"}`), h("span", {}, `${t("trainer")}：`, trainer)),
        bar(p), h("div", { class: "row small" }, h("span", {}, `${done} / ${total} ${t("items")}`), h("b", {}, `${p}%`))),
      groups,
      isAdmin() && h("button", { class: "danger", onclick: async () => { if (await ask(t("confirmDel", s.name), t("delInvite"))) store.del(`staff/${id}`).then(() => (location.hash = "#/")).catch(fail); } }, t("delStaff")));
  }, (e) => { stop(); set(h("p", {}, e.message)); });
}

// ── 教材列表 ──
function showLearn() {
  const adm = isAdmin();
  if (!cats.length && !lessons.length) {
    return set(h("div", { class: "card center" }, h("p", { class: "muted" }, t("noLessons")),
      adm && h("button", { class: "primary", onclick: () => editCat(null) }, "+ " + t("newCat"))));
  }
  set(adm && h("div", { class: "row end gap" }, h("button", { onclick: () => editCat(null) }, "+ " + t("newCat"))),
    visibleCats().map((c) => h("section", { class: "card" },
      h("div", { class: "row" }, h("h3", {}, catName(c)),
        adm && h("span", {}, h("button", { class: "link", onclick: () => editCat(c) }, t("edit")), h("a", { class: "btn", href: `#/new/${encodeURIComponent(c.id)}` }, "+ " + t("newLesson")))),
      lessonsOf(c.id).map((l) => h("a", { class: "lesson" + (l.active === false ? " off" : ""), href: `#/l/${encodeURIComponent(l.id)}` },
        h("span", {}, f(l, "title")), l.active === false ? h("small", {}, t("hidden")) : h("small", {}, "›"))))));
}

async function editCat(c) {
  const v = await formDlg(c ? t("editCat") : t("newCat"), [
    { name: "zh", label: t("catZh"), value: c?.zh, required: true },
    { name: "en", label: t("catEn"), value: c?.en },
    { name: "order", label: t("order"), value: c?.order ?? cats.length + 1, type: "number" },
  ]);
  if (!v) return;
  const data = { zh: v.zh.trim(), en: v.en.trim(), order: Number(v.order) || 99 };
  (c ? store.set(`cats/${c.id}`, data) : store.add("cats", data)).catch(fail);
}

// ── 單一教材 ──
function showLesson(id) {
  const l = lessons.find((x) => x.id === id);
  if (!l) return set(h("p", { class: "muted" }, lessons.length ? t("notFound") : t("loading")), h("a", { href: "#/learn", class: "back" }, t("back")));
  const c = cats.find((x) => x.id === l.cat);
  const steps = f(l, "steps") || [], tips = f(l, "tips") || [], simple = f(l, "simple");
  set(h("a", { href: "#/learn", class: "back", onclick: (e) => { if (history.length > 1) { e.preventDefault(); history.back(); } } }, t("back")),
    h("article", { class: "card lessonview" },
      h("div", { class: "muted small" }, catName(c)),
      h("h2", {}, f(l, "title")),
      simple && h("div", { class: "simple" }, h("b", {}, t("inShort")), h("p", {}, simple)),
      steps.length && h("div", {}, h("h3", {}, t("steps")), h("ol", {}, steps.map((s) => h("li", {}, s)))),
      tips.length && h("div", {}, h("h3", {}, t("tips")), h("ul", {}, tips.map((s) => h("li", {}, s)))),
      (l.videos || []).length && h("div", { class: "videos" }, h("h3", {}, t("videos")), l.videos.map(videoEl)),
      (l.photos || []).length && h("div", { class: "photos" }, l.photos.map((p) => h("img", { src: p, alt: f(l, "title"), loading: "lazy", onclick: () => { const o = h("div", { class: "lightbox", onclick: () => o.remove() }, h("img", { src: p })); document.body.append(o); } }))),
      isAdmin() && h("div", { class: "row end" }, h("a", { class: "btn primary", href: `#/edit/${encodeURIComponent(l.id)}` }, t("edit")))));
}

// ── 編輯教材（管理員） ──
function showEdit(id, newCat) {
  const l = id ? lessons.find((x) => x.id === id) : null;
  if (id && !l) return set(h("p", { class: "muted" }, t("loading")));
  let photos = [...(l?.photos || [])];
  const lines = (a) => (a || []).join("\n");
  const ta = (name, label, value, rows = 5) => h("label", { class: "field" }, h("span", {}, label), h("textarea", { name, rows }, value || ""));
  const inp = (name, label, value) => h("label", { class: "field" }, h("span", {}, label), h("input", { name, value: value || "" }));
  const $ph = h("div", { class: "photos edit" });
  const drawPhotos = () => $ph.replaceChildren(...photos.map((p, i) => h("div", { class: "ph" }, h("img", { src: p }),
    h("button", { type: "button", class: "x", "aria-label": "remove", onclick: () => { photos.splice(i, 1); drawPhotos(); } }, "×"))));
  drawPhotos();
  const file = h("input", { type: "file", accept: "image/*", multiple: true, onchange: async (e) => {
    for (const fl of e.target.files) { if (photos.length >= 6) { notify(t("photoMax")); break; } photos.push(await shrink(fl)); }
    e.target.value = ""; drawPhotos();
  } });
  const form = h("form", { class: "card stack", onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(form));
    const split = (s) => s.split("\n").map((x) => x.trim()).filter(Boolean);
    const data = {
      cat: v.cat, order: Number(v.order) || 99, active: form.active.checked, photos,
      videos: split(v.videos).filter((u) => /^https?:\/\//.test(u)),
      zh: { title: v.zhTitle.trim(), simple: v.zhSimple.trim(), steps: split(v.zhSteps), tips: split(v.zhTips) },
      en: { title: v.enTitle.trim(), simple: v.enSimple.trim(), steps: split(v.enSteps), tips: split(v.enTips) },
    };
    try {
      const nid = l ? (await store.set(`lessons/${l.id}`, data), l.id) : await store.add("lessons", data);
      location.hash = `#/l/${encodeURIComponent(nid)}`;
    } catch (err) { fail(err); }
  } },
    h("label", { class: "field" }, h("span", {}, t("category")),
      h("select", { name: "cat" }, visibleCats().map((c) => h("option", { value: c.id, selected: c.id === (l?.cat || newCat) }, catName(c))))),
    h("div", { class: "grid2" },
      h("label", { class: "field" }, h("span", {}, t("order")), h("input", { name: "order", type: "number", value: l?.order ?? lessonsOf(newCat, true).length + 1 })),
      h("label", { class: "check" }, h("input", { type: "checkbox", name: "active", checked: l ? l.active !== false : true }), t("active"))),
    h("div", { class: "grid2" },
      h("div", { class: "stack" }, inp("zhTitle", t("zhTitle"), l?.zh?.title), ta("zhSimple", t("zhSimple"), l?.zh?.simple, 3), ta("zhSteps", t("zhSteps"), lines(l?.zh?.steps), 8), ta("zhTips", t("zhTips"), lines(l?.zh?.tips), 4)),
      h("div", { class: "stack" }, inp("enTitle", t("enTitle"), l?.en?.title), ta("enSimple", t("enSimple"), l?.en?.simple, 3), ta("enSteps", t("enSteps"), lines(l?.en?.steps), 8), ta("enTips", t("enTips"), lines(l?.en?.tips), 4))),
    h("div", {}, h("h3", {}, t("videos")), ta("videos", t("videoLinks"), lines(l?.videos), 3), h("p", { class: "muted small" }, t("videoHelp"))),
    h("div", {}, h("h3", {}, t("photos")), $ph, h("label", { class: "btn" }, "+ " + t("addPhoto"), file), h("p", { class: "muted small" }, t("photoMax"))),
    h("div", { class: "row end" }, h("a", { class: "btn", href: l ? `#/l/${encodeURIComponent(l.id)}` : "#/learn" }, t("cancel")), h("button", { class: "primary" }, t("save"))));
  form.zhTitle.required = true;
  set(form);
}

// 影片：YouTube／Google 雲端硬碟連結直接嵌入播放，其他連結顯示成按鈕
function videoEl(url) {
  let m, src = null;
  if ((m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/))) src = `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0`;
  else if ((m = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/))) src = `https://drive.google.com/file/d/${m[1]}/preview`;
  return src ? h("div", { class: "vid" }, h("iframe", { src, loading: "lazy", allow: "fullscreen; picture-in-picture", allowfullscreen: true }))
    : h("a", { class: "btn", href: url, target: "_blank", rel: "noopener" }, "▶ " + t("openVideo"));
}

// 照片縮小成最長邊 900px 的 JPEG，避免資料太大
function shrink(fileObj) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      res(c.toDataURL("image/jpeg", 0.7));
    };
    img.onerror = rej;
    img.src = URL.createObjectURL(fileObj);
  });
}

// ── 管理：邀請連結 ──
function showAdmin() {
  const stop = loading();
  viewUnsub = store.watchCol("invites", (list) => {
    stop();
    list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const linkOf = (code) => location.origin + location.pathname + "?i=" + code;
    const roleSel = (inv) => h("select", { onchange: (e) => store.upd(`invites/${inv.id}`, { role: e.target.value }).catch(fail) },
      [["viewer", t("roleViewer")], ["trainer", t("roleTrainer")]].map(([v, lb]) => h("option", { value: v, selected: inv.role === v }, lb)));
    const copy = async (code) => {
      const url = linkOf(code);
      try { await navigator.clipboard.writeText(url); notify(t("copied")); }
      catch { notify(t("copyFallback") + "\n" + url); }
    };
    set(h("section", { class: "card stack" }, h("h3", {}, t("newInvite")),
      h("form", { class: "add", onsubmit: async (e) => {
        e.preventDefault();
        const fm = e.target, name = fm.name.value.trim();
        if (!name) return;
        const code = newCode();
        try { await store.set(`invites/${code}`, { name, role: fm.role.value, active: true, createdAt: Date.now() }); fm.reset(); copy(code); } catch (err) { fail(err); }
      } }, h("input", { name: "name", placeholder: t("invName"), required: true, maxlength: 20 }),
        h("select", { name: "role" }, h("option", { value: "viewer" }, t("roleViewer")), h("option", { value: "trainer" }, t("roleTrainer"))),
        h("button", { class: "primary" }, t("add"))),
      h("p", { class: "muted small" }, t("adminHint"))),
      h("section", { class: "card" }, h("h3", {}, t("invites")),
        list.length ? list.map((inv) => h("div", { class: "inv" + (inv.active ? "" : " off") },
          h("b", {}, inv.name), roleSel(inv),
          h("div", { class: "row gap" },
            h("button", { type: "button", onclick: () => copy(inv.id), disabled: !inv.active }, t("copy")),
            h("button", { type: "button", onclick: () => store.upd(`invites/${inv.id}`, { active: !inv.active }).catch(fail) }, inv.active ? t("disable") : t("enable")),
            h("button", { type: "button", class: "link", onclick: async () => { if (await ask(t("confirmDelInvite", inv.name), t("delInvite"))) store.del(`invites/${inv.id}`).catch(fail); } }, t("delInvite"))),
          !inv.active && h("small", { class: "muted" }, t("inactive")))) : h("p", { class: "muted" }, t("noInvites"))));
  }, (e) => { stop(); set(h("p", {}, e.message)); });
}

// ── 簽名板 ──
function openSign(title, done) {
  const dlg = document.getElementById("signDlg");
  const cv = dlg.querySelector("canvas");
  dlg.querySelector("h3").textContent = title;
  dlg.querySelector("p").textContent = t("signHere");
  dlg.querySelector("[data-clear]").textContent = t("rewrite");
  dlg.querySelector("[data-cancel]").textContent = t("cancel");
  dlg.querySelector("[data-ok]").textContent = t("ok");
  const ctx = cv.getContext("2d"), W = 600, H = 240;
  cv.width = W; cv.height = H;
  const wipe = () => { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H); };
  wipe();
  ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#111";
  let drawing = false, drew = false;
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  cv.onpointerdown = (e) => { drawing = true; cv.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.moveTo(...pos(e)); };
  cv.onpointermove = (e) => { if (!drawing) return; ctx.lineTo(...pos(e)); ctx.stroke(); drew = true; };
  cv.onpointerup = cv.onpointercancel = () => (drawing = false);
  dlg.querySelector("[data-clear]").onclick = () => { wipe(); drew = false; };
  dlg.querySelector("[data-cancel]").onclick = () => dlg.close();
  dlg.querySelector("[data-ok]").onclick = () => {
    if (!drew) return;
    const out = document.createElement("canvas"); out.width = 300; out.height = 120;
    out.getContext("2d").drawImage(cv, 0, 0, 300, 120);
    done(out.toDataURL("image/png")); dlg.close();
  };
  dlg.showModal();
}

if ("serviceWorker" in navigator && !DEMO) navigator.serviceWorker.register("./sw.js").catch(() => {});
