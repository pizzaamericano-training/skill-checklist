import { T } from "./i18n.js";
import { HELP } from "./help.js";
import { initLock, toggleLock, lockLabel } from "./lock.js";
import { store, DEMO, today, newCode, EDITORS } from "./store.js";

const $app = document.getElementById("app");
const $nav = document.getElementById("nav");
const $auth = document.getElementById("authBtn");
const $lang = document.getElementById("langBtn");

let lang = (() => { try { return localStorage.getItem("lang") || "zh"; } catch { return "zh"; } })();
let me = { role: "loading" };
let cats = [], lessons = [], people = [];
const openLessons = new Set(); // 員工頁上展開中的流程（重畫時保持展開）
let contentOn = false, viewUnsub = null;
const keepForm = () => /^#\/(edit|new)/.test(location.hash) && $app.querySelector("form");

const t = (k, ...a) => { const v = T[lang][k] ?? T.zh[k]; return typeof v === "function" ? v(...a) : v; };
const isAdmin = () => me.role === "admin";
const isEditor = () => me.role === "editor";
const isOwner = () => isAdmin() && EDITORS.includes((me.email || "").toLowerCase());
const canEdit = () => isAdmin() || isEditor(); // 編輯者的修改要送審
const canTrain = () => ["admin", "trainer", "editor"].includes(me.role);
const canView = () => ["admin", "trainer", "editor", "viewer"].includes(me.role);
const roleName = (r) => t({ admin: "roleAdmin", trainer: "roleTrainer", editor: "roleEditor" }[r] || "roleViewer");
let drafts = [], draftsOn = false, draftsLoaded = false, cleaned = false;
const pending = () => drafts.filter((d) => d.status === "pending");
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
// 每個步驟就是一個要打勾的小項；步驟的代號存在 lesson.sids（舊資料沒有就用 s1、s2…）
const stepsOf = (l) => {
  const zh = l.zh?.steps || [];
  if (!zh.length) return [{ id: "_", text: f(l, "title") }];
  const loc = f(l, "steps") || zh;
  return zh.map((x, i) => ({ id: l.sids?.[i] || `s${i + 1}`, text: loc[i] || x }));
};
const stepDone = (s, l, st) => s.steps?.[l.id]?.[st.id];
const pct = (s) => {
  let done = 0, total = 0;
  for (const l of trackLessons()) for (const st of stepsOf(l)) { total++; if (stepDone(s, l, st)) done++; }
  return { done, total, p: total ? Math.round((done / total) * 100) : 0 };
};
// 打勾時選老師（記住上一次選的人）
async function pickTeacher() {
  if (!people.length) { await notify(t("noPeople")); return null; }
  let last = ""; try { last = localStorage.getItem("lastTeacher") || ""; } catch {}
  const v = await formDlg(t("pickTeacher"), [{ name: "who", label: t("teacher"), type: "select", value: people.some((p) => p.name === last) ? last : people[0].name, options: people.map((p) => [p.name, p.name]) }]);
  if (!v?.who) return null;
  try { localStorage.setItem("lastTeacher", v.who); } catch {}
  return v.who;
}

// ── 手機返回鍵：頁面靠網址 #；對話框／大圖開著時多記一筆，按返回只關掉它 ──
let modalClose = null, pendingBack = null;
const inApp = () => !!history.state?.inApp;
function modalOpen(closeFn) { modalClose = closeFn; history.pushState({ inApp: true, modal: true }, ""); }
function modalDone() {
  if (!modalClose) return;
  modalClose = null;
  if (history.state?.modal) {
    pendingBack = new Promise((r) => addEventListener("popstate", () => { pendingBack = null; r(); }, { once: true }));
    history.back();
  }
}
addEventListener("popstate", () => { if (modalClose && !history.state?.modal) { const c = modalClose; modalClose = null; c(); } });
addEventListener("hashchange", () => { if (!history.state) history.replaceState({ inApp: true }, ""); });
document.querySelectorAll("dialog").forEach((d) => d.addEventListener("close", modalDone));
async function go(hash, replace) { if (pendingBack) await pendingBack; if (replace) location.replace(hash); else location.hash = hash; }
async function goBack(fallback) { if (pendingBack) await pendingBack; if (inApp()) history.back(); else location.replace(fallback); }
document.addEventListener("click", (e) => { const a = e.target.closest("a.back, a[data-back]"); if (a && inApp()) { e.preventDefault(); history.back(); } });

// ── 對話框（不用 alert/confirm） ──
function ask(msg, okText = t("yes"), cancel = true) {
  const d = document.getElementById("askDlg");
  d.querySelector("p").textContent = msg;
  const ok = d.querySelector("[data-yes]"), no = d.querySelector("[data-no]");
  ok.textContent = okText; no.textContent = t("cancel"); no.hidden = !cancel;
  return new Promise((res) => {
    ok.onclick = () => { modalDone(); d.close(); res(true); };
    no.onclick = () => { modalDone(); d.close(); res(false); };
    d.oncancel = () => res(false);
    d.showModal(); modalOpen(() => { d.close(); res(false); });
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
        : h("input", { name: fd.name, value: fd.value ?? "", type: fd.type || "text", required: fd.required, step: fd.type === "number" ? "any" : null }))),
    h("div", { class: "row end" }, h("button", { type: "button", "data-c": true }, t("cancel")), h("button", { class: "primary" }, t("save"))));
  d.replaceChildren(form);
  return new Promise((res) => {
    form.querySelector("[data-c]").onclick = () => { modalDone(); d.close(); res(null); };
    form.onsubmit = (e) => { e.preventDefault(); const o = Object.fromEntries(new FormData(form)); modalDone(); d.close(); res(o); };
    d.oncancel = () => res(null);
    d.showModal(); modalOpen(() => { d.close(); res(null); });
  });
}

// ── 圖示（線條風格，跟著文字顏色） ──
const ICONS = {
  progress: "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
  learn: "M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z",
  review: "M9 2h6v4H9zM16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 14l2 2 4-4",
  admin: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
};
function icon(k) {
  const s = document.createElement("span"); s.className = "ic"; s.setAttribute("aria-hidden", "true");
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[k]}"/></svg>`;
  return s;
}
const CAT_EMOJI = { newbie: "📘", before: "🌅", during: "🍕", after: "🌙" };
const CAT_EMOJI_NAME = { "常見問題": "❓" };
const emo = (c) => { const e = CAT_EMOJI[c.id] || CAT_EMOJI_NAME[c.zh]; return e && h("span", { class: "emo", "aria-hidden": "true" }, e); };

// ── 頁首 ──
// 一般同事：右上角選單「我的連結」＋第一次進來提醒一次
const myLink = () => { try { const c = localStorage.getItem("inviteCode"); return c ? location.origin + location.pathname + "?i=" + c : ""; } catch { return ""; } };
async function showMyLink() {
  const url = myLink(); if (!url) return;
  const msg = t("shareMsg", me.name || "") + "\n" + url;
  try { await navigator.clipboard.writeText(msg); await notify(t("myLinkCopied") + "\n\n" + url); }
  catch { await notify(t("copyFallback") + "\n" + url); }
}
let linkTipShown = false;
function linkTip() {
  if (linkTipShown || isAdmin() || !canView() || !myLink()) return;
  linkTipShown = true;
  try { if (localStorage.getItem("linkTipDone")) return; localStorage.setItem("linkTipDone", "1"); } catch { return; }
  setTimeout(() => notify(t("linkTip")), 600);
}

function header() {
  document.documentElement.lang = lang === "en" ? "en" : "zh-Hant";
  document.title = t("app");
  document.getElementById("title").textContent = t("app");
  $lang.textContent = t("lang");
  $auth.textContent = me.role === "admin" ? t("logout") : t("adminLogin");
  $auth.hidden = DEMO; // 一律顯示：用過員工連結的手機也能直接登入管理員
  const np = pending().length;
  const tabs = canView() ? [["#/", t("progress"), "progress"], ["#/learn", t("learn"), "learn"],
    ...(isAdmin() ? [["#/review", t("review"), "review", np], ["#/admin", t("admin"), "admin"]] : []),
    ...(isEditor() ? [["#/review", t("mine"), "review", np]] : [])] : [];
  const who = `${me.name || ""}・${roleName(me.role)}`;
  const $who = document.getElementById("who");
  $who.textContent = who; $who.hidden = !canView();
  document.getElementById("fsLabel").textContent = lang === "en" ? "Text size" : "字體大小";
  const $hp = document.getElementById("helpBtn");
  $hp.textContent = t("help"); $hp.hidden = !canView(); $hp.onclick = () => go("#/help");
  const $ml = document.getElementById("myLinkBtn");
  $ml.textContent = t("myLink"); $ml.hidden = isAdmin() || !canView() || !myLink();
  $ml.onclick = showMyLink;
  const $lk = document.getElementById("lockBtn");
  $lk.textContent = lockLabel(); $lk.hidden = DEMO && !/[?&]lock/.test(location.search);
  $lk.onclick = async () => { document.getElementById("menu").hidden = true; await toggleLock(notify); header(); };
  const hs = location.hash;
  const cur = /^#\/(learn|l\/|edit|new)/.test(hs) ? "#/learn" : /^#\/(review|d\/)/.test(hs) ? "#/review" : hs.startsWith("#/admin") ? "#/admin" : "#/";
  $nav.replaceChildren(...tabs.map(([href, l, ic, n]) => h("a", { href, class: href === cur ? "on" : "", "aria-current": href === cur ? "page" : false },
      icon(ic), h("span", { class: "lbl" }, l), n ? h("b", { class: "badge" }, String(n)) : null)),
    ...(canView() ? [h("span", { class: "who" }, who)] : []));
  $nav.hidden = !canView();
}
$lang.onclick = () => { lang = lang === "zh" ? "en" : "zh"; try { localStorage.setItem("lang", lang); } catch {} route(); };
$auth.onclick = () => {
  if (me.role === "admin") store.logout();
  else store.loginAdmin().catch((e) => { if (e?.code !== "auth/popup-closed-by-user" && e?.code !== "auth/cancelled-popup-request") notify(t("loginFail") + (e?.message || e)); });
};

// 請瀏覽器不要自動清掉這個網站的資料（登入狀態、邀請碼、離線資料）
try { navigator.storage?.persist?.().catch(() => {}); } catch {}
initLock();

// 等整個檔案載入完才開始（示範模式會立刻回呼）
queueMicrotask(() => store.onRole((r) => {
  // 員工的手機按了「管理員登入」但選到不是管理員的帳號：提示後自動登出，回到原本的員工身分
  if (r.reason === "notAdmin" && myLink()) { notify(t("notAdmin")); store.logout(); return; }
  me = r;
  if (canView() && !contentOn) {
    contentOn = true;
    store.watchCol("cats", (c) => { cats = c; if (!keepForm()) route(); });
    store.watchCol("lessons", (l) => { lessons = l; if (!keepForm()) route(); });
    store.watchCol("people", (p) => { people = sortBy(p); if (!keepForm()) route(); }, () => {});
  }
  if (canEdit() && !draftsOn) {
    draftsOn = true;
    const cb = (d) => { drafts = d.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); draftsLoaded = true; if (!keepForm()) route(); };
    if (isAdmin()) store.watchCol("drafts", cb, () => {}); else store.watchWhere("drafts", "uid", me.uid, cb, () => {});
  }
  route();
  linkTip();
  if (isAdmin() && !cleaned) { cleaned = true; setTimeout(cleanPhotos, 8000); }
}));
window.addEventListener("hashchange", route);

function route() {
  clearTimeout(loadTimer); loadTimer = null;
  header();
  if (viewUnsub) { viewUnsub(); viewUnsub = null; }
  if (me.role === "loading") return set(h("p", { class: "muted" }, t("loading")));
  if (!canView()) {
    const msg = me.reason === "badLink" ? t("badLink") : me.reason === "notAdmin" ? t("notAdmin") + " " + t("noAccess") : t("noAccess");
    return set(h("div", { class: "card center stack" }, h("p", {}, msg),
      h("form", { class: "add", onsubmit: (e) => {
        e.preventDefault();
        const v = e.target.code.value.trim(), m = v.match(/[?&]i=([\w-]+)/), code = m ? m[1] : (/^[\w-]{8,}$/.test(v) ? v : "");
        if (!code) return notify(t("pasteBad"));
        try { localStorage.setItem("inviteCode", code); } catch {}
        location.reload();
      } }, h("input", { name: "code", placeholder: t("pastePh"), required: true }), h("button", { class: "primary" }, t("pasteGo"))),
      h("p", { class: "muted small" }, t("pasteHint"))));
  }
  const hs = location.hash;
  let m;
  if ((m = hs.match(/^#\/s\/(.+)$/))) return showStaff(decodeURIComponent(m[1]));
  if (hs === "#/learn") return showLearn();
  if ((m = hs.match(/^#\/l\/(.+)$/))) return showLesson(decodeURIComponent(m[1]));
  if (canEdit() && (m = hs.match(/^#\/edit\/(.+)$/))) return showEdit(decodeURIComponent(m[1]));
  if (canEdit() && (m = hs.match(/^#\/new\/(.+)$/))) return showEdit(null, decodeURIComponent(m[1]));
  if (canEdit() && hs === "#/review") return showReview();
  if (canEdit() && (m = hs.match(/^#\/d\/(.+)$/))) return showDraft(decodeURIComponent(m[1]));
  if (isAdmin() && hs === "#/admin") return showAdmin();
  if (hs === "#/help") return showHelp();
  return showList();
}

// 載入太久：自動重試 2 次（每次 8 秒），還不行才顯示「重新整理」按鈕
let loadTimer = null, loadRetry = 0;
function loading() {
  set(h("p", { class: "muted" }, t("loading")));
  clearTimeout(loadTimer);
  loadTimer = setTimeout(loadSlow, 8000);
  return () => { clearTimeout(loadTimer); loadTimer = null; loadRetry = 0; };
}
addEventListener("store-error", () => { if (loadTimer) loadSlow(); });
function loadSlow() {
  clearTimeout(loadTimer); loadTimer = null;
  if (loadRetry < 2) { loadRetry++; route(); return; }
  loadRetry = 0;
  set(h("div", { class: "card center stack" }, h("p", { class: "muted" }, t("slow")),
    h("div", {}, h("button", { class: "primary", onclick: () => location.reload() }, t("reload")))));
}

// ── 使用說明：依權限只顯示看得到的段落 ──
const LEVEL = { viewer: 0, trainer: 1, editor: 2, admin: 3 };
function showHelp() {
  const lv = LEVEL[me.role] ?? 0;
  const tag = (n) => n > 0 && lv === 3 ? h("small", { class: "tag" }, t(["", "helpLv1", "helpLv2", "helpLv3"][n])) : null;
  set(h("section", { class: "card" }, h("h2", {}, t("helpTitle")), h("p", { class: "muted small" }, t("helpFor", roleName(me.role)))),
    (HELP[lang] || HELP.zh).filter((s) => s.lv <= lv).map((s) => h("section", { class: "card help" },
      h("div", { class: "row" }, h("h3", {}, s.title), tag(s.lv)),
      h("ul", {}, s.items.map((x) => h("li", {}, x))))));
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
      try { const id = await store.add("staff", { name, startDate: fm.date.value || today(), createdAt: Date.now(), checks: {}, signs: {} }); go(`#/s/${id}`); } catch (err) { fail(err); }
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
      const gDone = ls.filter((l) => stepsOf(l).every((st) => stepDone(s, l, st))).length;
      return h("section", { class: "card" },
        h("div", { class: "row cathead" }, h("h3", {}, emo(c), catName(c)), h("span", { class: gDone === ls.length ? "ok small" : "muted small" }, `${gDone}/${ls.length}`)),
        ls.map((l) => {
          const sts = stepsOf(l), n = sts.filter((st) => stepDone(s, l, st)).length, all = n === sts.length;
          const d = h("details", { class: "lsn" + (all ? " done" : ""), open: openLessons.has(l.id),
            ontoggle: () => { if (d.open) openLessons.add(l.id); else openLessons.delete(l.id); } },
            h("summary", {}, h("span", { class: "lt" }, all ? "✓ " : "", f(l, "title")), h("small", { class: all ? "ok" : "muted" }, `${n}/${sts.length}`)),
            sts.map((st) => {
              const ck = stepDone(s, l, st);
              return h("label", { class: "item" + (ck ? " done" : "") },
                h("input", { type: "checkbox", checked: !!ck, disabled: !ed, "aria-label": st.text, onchange: async (e) => {
                  const box = e.target;
                  if (box.checked) {
                    const who = await pickTeacher();
                    if (!who) { box.checked = false; return; }
                    upd({ [`steps.${l.id}.${st.id}`]: { t: who, d: today() } });
                  } else if (await ask(t("confirmUncheck"))) upd({ [`steps.${l.id}.${st.id}`]: null });
                  else box.checked = true;
                } }),
                h("span", {}, st.text),
                ck ? h("small", { class: "who2" }, `${ck.t}・${(ck.d || "").slice(5).replace("-", "/")}`) : null);
            }),
            h("a", { class: "small more", href: `#/l/${encodeURIComponent(l.id)}` }, t("viewLesson") + " ›"));
          return d;
        }));
    });
    set(h("a", { href: "#/", class: "back" }, t("back")),
      h("section", { class: "card" }, h("h2", {}, s.name),
        h("div", { class: "row small" }, h("span", {}, `${t("started")} ${s.startDate || "-"}`), h("span", {}, `${t("trainer")}：`, trainer)),
        bar(p), h("div", { class: "row small" }, h("span", {}, `${done} / ${total} ${t("items")}`), h("b", {}, `${p}%`))),
      groups,
      isAdmin() && h("button", { class: "danger", onclick: async () => { if (await ask(t("confirmDel", s.name), t("delInvite"))) store.del(`staff/${id}`).then(() => go("#/", true)).catch(fail); } }, t("delStaff")));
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
    isEditor() && h("p", { class: "muted small" }, t("editorHint")),
    visibleCats().map((c) => h("section", { class: "card" },
      h("div", { class: "row cathead" }, h("h3", {}, emo(c), catName(c), h("small", { class: "cnt" }, String(lessonsOf(c.id).length))),
        canEdit() && h("span", {}, adm && h("button", { class: "link", onclick: () => editCat(c) }, t("edit")), h("a", { class: "btn", href: `#/new/${encodeURIComponent(c.id)}` }, "+ " + t("newLesson")))),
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
  const mineP = isEditor() && pending().find((d) => d.lessonId === id);
  set(h("a", { href: "#/learn", class: "back" }, t("back")),
    mineP && h("a", { class: "card note", href: `#/d/${mineP.id}` }, t("hasPending")),
    lessonArticle(l, canEdit() && h("div", { class: "row end" }, h("a", { class: "btn primary", href: `#/edit/${encodeURIComponent(l.id)}` }, t("edit")))));
}

function lessonArticle(l, extra) {
  const c = cats.find((x) => x.id === l.cat);
  const steps = f(l, "steps") || [], tips = f(l, "tips") || [], simple = f(l, "simple");
  return h("article", { class: "card lessonview" },
      h("div", { class: "muted small" }, catName(c)),
      h("h2", {}, f(l, "title")),
      simple && h("div", { class: "simple" }, h("b", {}, t("inShort")), h("p", {}, simple)),
      steps.length > 0 && h("div", {}, h("h3", {}, t("steps")), h("ol", {}, steps.map((s) => h("li", {}, s)))),
      tips.length > 0 && h("div", {}, h("h3", {}, t("tips")), h("ul", {}, tips.map((s) => h("li", {}, s)))),
      (l.videos || []).length > 0 && h("div", { class: "videos" }, h("h3", {}, t("videos")), l.videos.map(videoEl)),
      (l.photos || []).length > 0 && h("div", { class: "photos" }, l.photos.map(photoNorm).map((p) => {
        const img = h("img", { alt: p.cap || f(l, "title"), loading: "lazy" });
        photoSrc(p).then((src) => { if (src) img.src = src; });
        img.onclick = () => { if (!img.src) return; const o = h("div", { class: "lightbox", onclick: () => { modalDone(); o.remove(); } }, h("figure", {}, h("img", { src: img.src }), p.cap && h("figcaption", {}, p.cap))); document.body.append(o); modalOpen(() => o.remove()); };
        return h("figure", { class: "pfig" }, img, p.cap && h("figcaption", {}, p.cap));
      })),
      extra);
}

// ── 編輯教材（管理員） ──
function showEdit(id, newCat) {
  const l0 = id ? lessons.find((x) => x.id === id) : null;
  if (id && !l0) return set(h("p", { class: "muted" }, t("loading")));
  // 編輯者若已有送審中的版本，就接著改那一版
  const myDraft = isEditor() && id ? pending().find((d) => d.lessonId === id) : null;
  const l = myDraft ? { ...l0, ...myDraft.data, id } : l0;
  let photos = (l?.photos || []).map(photoNorm);
  const lines = (a) => (a || []).join("\n");
  const ta = (name, label, value, rows = 5) => h("label", { class: "field" }, h("span", {}, label), h("textarea", { name, rows }, value || ""));
  const inp = (name, label, value) => h("label", { class: "field" }, h("span", {}, label), h("input", { name, value: value || "" }));
  const $ph = h("div", { class: "photos edit" });
  const drawPhotos = () => $ph.replaceChildren(...photos.map((p, i) => {
    const img = h("img", { alt: "" });
    photoSrc(p).then((src) => { if (src) img.src = src; });
    return h("div", { class: "ph" }, h("div", { class: "phimg" }, img,
        h("button", { type: "button", class: "x", "aria-label": "remove", onclick: () => { photos.splice(i, 1); drawPhotos(); } }, "×")),
      h("textarea", { rows: 2, class: "cap", placeholder: t("capPh"), oninput: (e) => { p.cap = e.target.value; } }, p.cap || ""));
  }));
  drawPhotos();
  const file = h("input", { type: "file", accept: "image/*", multiple: true, onchange: async (e) => {
    for (const fl of e.target.files) { if (photos.length >= PHOTO_MAX) { notify(t("photoMax")); break; } photos.push({ src: await shrink(fl), cap: "" }); }
    e.target.value = ""; drawPhotos();
  } });
  const form = h("form", { class: "card stack", onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(form));
    const split = (s) => s.split("\n").map((x) => x.trim()).filter(Boolean);
    const data = {
      cat: v.cat, order: Number(v.order) || 99, active: form.active.checked, photos,
      videos: split(v.videos).filter((u) => /^https?:\/\//.test(u)),
      zh: { title: v.zhTitle.trim(), simple: v.zhSimple.trim(), steps: stepsOfForm(form, "zh"), tips: split(v.zhTips) },
      en: { title: v.enTitle.trim(), simple: v.enSimple.trim(), steps: stepsOfForm(form, "en"), tips: split(v.enTips) },
    };
    data.updatedAt = Date.now();
    data.sids = keepStepIds(l, data.zh.steps);
    try { data.photos = await savePhotos(photos); } catch (err) { return fail(err); }
    trashPhotos(photoIds(l?.photos), photoIds(data.photos));
    try {
      if (isEditor()) {
        await store.add("drafts", { lessonId: l?.id || null, data, uid: me.uid, by: me.name || "", status: "pending", createdAt: Date.now() });
        if (myDraft) await store.del(`drafts/${myDraft.id}`);
        await notify(t("sentReview"));
        go("#/review", true);
        return;
      }
      const nid = l ? (await store.set(`lessons/${l.id}`, data), l.id) : await store.add("lessons", data);
      if (l) goBack(`#/l/${encodeURIComponent(nid)}`); else go(`#/l/${encodeURIComponent(nid)}`, true);
    } catch (err) { fail(err); }
  } },
    h("label", { class: "field" }, h("span", {}, t("category")),
      h("select", { name: "cat" }, visibleCats().map((c) => h("option", { value: c.id, selected: c.id === (l?.cat || newCat) }, catName(c))))),
    h("div", { class: "grid2" },
      h("label", { class: "field" }, h("span", {}, t("order")), h("input", { name: "order", type: "number", step: "any", value: l?.order ?? lessonsOf(newCat, true).length + 1 })),
      h("label", { class: "check" }, h("input", { type: "checkbox", name: "active", checked: l ? l.active !== false : true }), t("active"))),
    langTabs(),
    h("div", { class: "langpanes" },
      h("div", { class: "stack", "data-lang": "zh" }, inp("zhTitle", t("zhTitle"), l?.zh?.title), ta("zhSimple", t("zhSimple"), l?.zh?.simple, 3), stepList("zh", t("zhSteps"), l?.zh?.steps), ta("zhTips", t("zhTips"), lines(l?.zh?.tips), 4)),
      h("div", { class: "stack", "data-lang": "en", hidden: true }, inp("enTitle", t("enTitle"), l?.en?.title), ta("enSimple", t("enSimple"), l?.en?.simple, 3), stepList("en", t("enSteps"), l?.en?.steps), ta("enTips", t("enTips"), lines(l?.en?.tips), 4))),
    h("div", {}, h("h3", {}, t("videos")), ta("videos", t("videoLinks"), lines(l?.videos), 3), h("div", { class: "row" }, h("a", { class: "btn", href: "https://www.youtube.com/upload", target: "_blank", rel: "noopener" }, "▶ " + t("ytUpload")), h("p", { class: "muted small", style: "flex:1 1 220px;margin:0" }, t("videoHelp")))),
    h("div", {}, h("h3", {}, t("photos")), $ph, h("label", { class: "btn" }, "+ " + t("addPhoto"), file), h("p", { class: "muted small" }, t("photoMax"))),
    h("div", { class: "row end savebar" }, h("a", { class: "btn", "data-back": true, href: l ? `#/l/${encodeURIComponent(l.id)}` : "#/learn" }, t("cancel")), h("button", { class: "primary" }, isEditor() ? t("submitReview") : t("save"))));
  // 中文／English 切換：一次只顯示一種語言，欄位比較寬
  function langTabs() {
    const btn = (k, label) => h("button", { type: "button", class: "segbtn" + (k === "zh" ? " on" : ""), "data-k": k, onclick: () => showLang(k) }, label);
    return h("div", { class: "seg", role: "tablist" }, btn("zh", "中文"), btn("en", "English"));
  }
  function showLang(k) {
    form.querySelectorAll(".segbtn").forEach((b) => b.classList.toggle("on", b.dataset.k === k));
    form.querySelectorAll("[data-lang]").forEach((d) => (d.hidden = d.dataset.lang !== k));
    form.querySelectorAll(`[data-lang="${k}"] textarea`).forEach(growTa);
  }
  form.zhTitle.required = true;
  // 中文標題沒填時，切回中文再讓瀏覽器提示
  form.querySelector("button.primary").addEventListener("click", () => { if (!form.zhTitle.value.trim()) showLang("zh"); });
  if (isEditor()) form.prepend(h("p", { class: "note" }, t("editorHint")));
  set(form);
}

// 影片：YouTube／Google 雲端硬碟連結直接嵌入播放，其他連結顯示成按鈕
function videoEl(url) {
  let m, src = null;
  if ((m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/))) src = `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0&playsinline=1`;
  else if ((m = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/))) src = `https://drive.google.com/file/d/${m[1]}/preview`;
  return src ? h("div", { class: "vid" }, h("iframe", { src, loading: "lazy", allow: "fullscreen; picture-in-picture", allowfullscreen: true }))
    : h("a", { class: "btn", href: url, target: "_blank", rel: "noopener" }, "▶ " + t("openVideo"));
}

// ── 步驟編輯器：一格一個步驟，「＋ 新增步驟」會出現下一格；Enter 也會新增下一格；可上下移動、刪除 ──
const growTa = (x) => { x.style.height = "auto"; x.style.height = x.scrollHeight + 2 + "px"; };
const stepsOfForm = (form, key) => [...form.querySelectorAll(`textarea[data-step="${key}"]`)].map((x) => x.value.trim()).filter(Boolean);
function stepList(key, label, vals) {
  const list = h("div", { class: "steplist", tabindex: "-1" });
  const count = h("small", { class: "muted" });
  // 自己畫的右側滑條（手機也一直看得到，可以用手指拖）
  const thumb = h("div", { class: "sthumb" }), track = h("div", { class: "strk", "aria-hidden": "true" }, thumb);
  const bar = () => {
    const { scrollTop: st, scrollHeight: sh, clientHeight: ch } = list;
    track.hidden = sh <= ch + 1; if (track.hidden) return;
    const th = Math.max(36, (ch * ch) / sh), max = track.clientHeight - th;
    thumb.style.height = th + "px"; thumb.style.top = (st / (sh - ch)) * max + "px";
  };
  list.addEventListener("scroll", bar, { passive: true });
  if ("ResizeObserver" in window) new ResizeObserver(bar).observe(list);
  let drag = null;
  thumb.onpointerdown = (e) => { e.preventDefault(); thumb.setPointerCapture(e.pointerId); drag = { y: e.clientY, st: list.scrollTop }; };
  thumb.onpointermove = (e) => {
    if (!drag) return;
    const max = track.clientHeight - thumb.offsetHeight, range = list.scrollHeight - list.clientHeight;
    list.scrollTop = drag.st + (e.clientY - drag.y) * (max > 0 ? range / max : 0);
  };
  thumb.onpointerup = thumb.onpointercancel = () => (drag = null);
  track.onpointerdown = (e) => { if (e.target !== track) return; const r = track.getBoundingClientRect(); list.scrollTop = ((e.clientY - r.top) / r.height) * (list.scrollHeight - list.clientHeight); };
  const renum = () => { [...list.children].forEach((r, i) => { r.querySelector(".sn").textContent = String(i + 1); }); count.textContent = t("stepCount", list.children.length); requestAnimationFrame(bar); };
  // 只在框框裡捲動，不帶動整頁
  const focusRow = (r) => {
    const x = r.querySelector("textarea"); x.focus({ preventScroll: true });
    const top = r.offsetTop - list.offsetTop, bottom = top + r.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top - 4;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight + 4;
  };
  const row = (v = "") => {
    const x = h("textarea", { rows: 1, "data-step": key, "aria-label": label, oninput: (e) => { growTa(e.target); bar(); },
      onkeydown: (e) => {
        if (e.key !== "Enter" || e.shiftKey || e.isComposing || e.keyCode === 229) return;
        e.preventDefault(); const n = row(); r.after(n); renum(); focusRow(n);
      },
      onpaste: (e) => {
        const txt = e.clipboardData?.getData("text") || "";
        const parts = txt.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        if (parts.length < 2) return;
        e.preventDefault();
        x.value = (x.value + parts[0]).trim(); growTa(x);
        let last = r; for (const p of parts.slice(1)) { const n = row(p); last.after(n); last = n; }
        renum();
      } }, v);
    const r = h("div", { class: "steprow" }, h("span", { class: "sn", "aria-hidden": "true" }), x,
      h("div", { class: "sbtn" },
        h("button", { type: "button", "aria-label": t("moveUp"), onclick: () => { if (r.previousElementSibling) { r.previousElementSibling.before(r); renum(); } } }, "↑"),
        h("button", { type: "button", "aria-label": t("moveDown"), onclick: () => { if (r.nextElementSibling) { r.nextElementSibling.after(r); renum(); } } }, "↓"),
        h("button", { type: "button", class: "sx", "aria-label": t("delInvite"), onclick: () => { r.remove(); if (!list.children.length) list.append(row()); renum(); } }, "✕")));
    requestAnimationFrame(() => growTa(x));
    return r;
  };
  ((vals || []).length ? vals : [""]).forEach((v) => list.append(row(v)));
  renum();
  return h("div", { class: "field" }, h("div", { class: "row" }, h("span", {}, label), count), h("div", { class: "stepbox" }, list, track),
    h("button", { type: "button", class: "addstep", onclick: () => { const n = row(); list.append(n); renum(); focusRow(n); } }, "＋ " + t("addStep")));
}

// 改步驟時盡量保留原本的代號，已經打勾的紀錄才不會不見：文字一樣的沿用；數量沒變就照位置沿用
function keepStepIds(l, newSteps) {
  const old = l?.zh?.steps || [], oldIds = old.map((_, i) => l?.sids?.[i] || `s${i + 1}`);
  const used = new Set(), taken = new Set(oldIds);
  const fresh = () => { let k; do k = "x" + Math.random().toString(36).slice(2, 7); while (taken.has(k)); taken.add(k); return k; };
  const pass1 = newSteps.map((txt) => { const k = old.findIndex((o, j) => o === txt && !used.has(j)); if (k >= 0) used.add(k); return k; });
  return newSteps.map((_, i) => {
    let k = pass1[i];
    if (k < 0 && old.length === newSteps.length && !used.has(i)) { used.add(i); k = i; }
    return k >= 0 ? oldIds[k] : fresh();
  });
}

// ── 照片：每張存成 media/{id} 一份（一份上限 1MB），教材只記 { id, cap } ──
const PHOTO_MAX = 12;
const mediaCache = new Map();
// 舊資料是一串圖片字串；新資料是 { id, cap }；剛選的照片是 { src, cap }
const photoNorm = (p) => typeof p === "string" ? { src: p, cap: "" } : { ...p };
function photoSrc(p) {
  if (p.src) return Promise.resolve(p.src);
  if (!p.id) return Promise.resolve(null);
  if (!mediaCache.has(p.id)) mediaCache.set(p.id, store.get(`media/${p.id}`).then((d) => d?.data || null).catch(() => { mediaCache.delete(p.id); return null; }));
  return mediaCache.get(p.id);
}
async function savePhotos(list) {
  const out = [];
  for (const p of list) {
    let id = p.id;
    if (!id && p.src) { id = await store.add("media", { data: p.src, createdAt: Date.now(), by: me.name || "" }); mediaCache.set(id, Promise.resolve(p.src)); }
    if (id) out.push({ id, cap: (p.cap || "").trim() });
  }
  return out;
}

// ── 不用的照片：先記在 trash/{照片代號}，14 天後管理員打開網站時自動刪掉 ──
// （14 天內還能從舊版本救回；刪之前會再確認沒有任何教材或送審在用）
const photoIds = (list) => (list || []).map((p) => (typeof p === "string" ? null : p.id)).filter(Boolean);
function trashPhotos(before, after) {
  const keep = new Set(after);
  for (const id of before) if (!keep.has(id)) store.set(`trash/${id}`, { at: Date.now() }).catch(() => {});
}
async function cleanPhotos() {
  try {
    if (!isAdmin() || !lessons.length || !draftsLoaded) return;
    const used = new Set([...lessons.flatMap((l) => photoIds(l.photos)), ...drafts.flatMap((d) => photoIds(d.data?.photos))]);
    const cutoff = Date.now() - 14 * 24 * 3600 * 1000;
    for (const tr of await store.list("trash")) {
      if ((tr.at || 0) > cutoff) continue;
      if (!used.has(tr.id)) { await store.del(`media/${tr.id}`); mediaCache.delete(tr.id); }
      await store.del(`trash/${tr.id}`);
    }
  } catch (e) { console.warn("cleanPhotos", e); }
}

// 照片縮小成最長邊 1280px 的 JPEG（每張約 150–300KB）
function shrink(fileObj) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1280 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      let q = 0.8, out = c.toDataURL("image/jpeg", q);
      while (out.length > 700000 && q > 0.4) { q -= 0.1; out = c.toDataURL("image/jpeg", q); }
      res(out);
    };
    img.onerror = rej;
    img.src = URL.createObjectURL(fileObj);
  });
}

// ── 審核（管理員）／我的送審（編輯者） ──
const FIELDS = [["title", "fTitle"], ["simple", "fSimple"], ["steps", "fSteps"], ["tips", "fTips"]];
function changesOf(d) {
  const cur = lessons.find((x) => x.id === d.lessonId);
  if (!cur) return [t("newLessonDraft")];
  const n = d.data, same = (a, b) => JSON.stringify(a ?? "") === JSON.stringify(b ?? "");
  const out = [];
  for (const lg of ["zh", "en"]) for (const [k, lb] of FIELDS) if (!same(cur[lg]?.[k], n[lg]?.[k])) out.push(`${t(lb)}（${lg === "zh" ? "中" : "EN"}）`);
  if (!same(cur.photos || [], n.photos)) out.push(`${t("photos")} ${(cur.photos || []).length}→${(n.photos || []).length}`);
  if (!same(cur.videos || [], n.videos)) out.push(`${t("videos")} ${(cur.videos || []).length}→${(n.videos || []).length}`);
  if (cur.cat !== n.cat) out.push(t("category"));
  if ((cur.order ?? 99) !== n.order) out.push(t("fOrder"));
  if ((cur.active !== false) !== n.active) out.push(n.active ? t("fOn") : t("fOff"));
  if ((cur.updatedAt || 0) > (d.createdAt || 0)) out.push("⚠ " + t("changedSince"));
  return out.length ? out : [t("noChange")];
}
const draftTitle = (d) => f(d.data, "title") || f(lessons.find((x) => x.id === d.lessonId), "title") || "";
async function approve(d) {
  try {
    const old = lessons.find((x) => x.id === d.lessonId);
    if (old) { await store.set(`lessons/${d.lessonId}`, d.data); trashPhotos(photoIds(old.photos), photoIds(d.data.photos)); }
    else await store.add("lessons", d.data);
    await store.del(`drafts/${d.id}`);
    goBack("#/review");
  } catch (err) { fail(err); }
}
async function reject(d) {
  const v = await formDlg(t("rejectTitle"), [{ name: "note", label: t("rejectNote") }]);
  if (!v) return;
  store.upd(`drafts/${d.id}`, { status: "rejected", note: v.note.trim(), reviewedAt: Date.now() }).then(() => goBack("#/review")).catch(fail);
}
const withdraw = async (d) => { if (await ask(t("confirmWithdraw"), t("delInvite"))) store.del(`drafts/${d.id}`).then(() => { trashPhotos(photoIds(d.data?.photos), []); goBack("#/review"); }).catch(fail); };
const when = (ms) => ms ? new Date(ms).toLocaleString(lang === "en" ? "en-US" : "zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
function draftActions(d) {
  return h("div", { class: "row end gap" },
    isAdmin() && d.status === "pending" && [h("button", { onclick: () => reject(d) }, t("reject")), h("button", { class: "primary", onclick: () => approve(d) }, t("approve"))],
    isAdmin() && d.status === "rejected" && h("button", { class: "link", onclick: () => withdraw(d) }, t("delInvite")),
    isEditor() && h("button", { class: "link", onclick: () => withdraw(d) }, d.status === "pending" ? t("withdraw") : t("delInvite")),
    isEditor() && d.status === "rejected" && d.lessonId && h("a", { class: "btn", href: `#/edit/${encodeURIComponent(d.lessonId)}` }, t("editAgain")));
}
function draftCard(d) {
  return h("div", { class: "card draft" + (d.status === "rejected" ? " off" : "") },
    h("div", { class: "row" }, h("b", {}, draftTitle(d)), h("span", { class: "tag " + d.status }, d.status === "pending" ? t("stPending") : t("stRejected"))),
    h("div", { class: "muted small" }, `${d.by || "?"}・${when(d.createdAt)}`),
    h("div", { class: "small" }, t("changes") + "：" + changesOf(d).join("、")),
    d.status === "rejected" && d.note && h("div", { class: "small note" }, t("rejectNote") + "：" + d.note),
    h("div", { class: "row end gap" }, h("a", { class: "btn", href: `#/d/${d.id}` }, t("preview")), draftActions(d)));
}
function showReview() {
  const p = pending(), r = drafts.filter((d) => d.status === "rejected");
  set(h("h2", {}, isAdmin() ? t("review") : t("mine")),
    h("p", { class: "muted small" }, isAdmin() ? t("reviewHint") : t("editorHint")),
    p.length ? p.map(draftCard) : h("p", { class: "muted" }, t("noPending")),
    r.length && [h("h3", { class: "gapTop" }, t("stRejected")), r.map(draftCard)]);
}
function showDraft(id) {
  const d = drafts.find((x) => x.id === id);
  if (!d) return set(h("a", { href: "#/review", class: "back" }, t("back")), h("p", { class: "muted" }, t("notFound")));
  const cur = lessons.find((x) => x.id === d.lessonId);
  set(h("a", { href: "#/review", class: "back" }, t("back")),
    draftCard(d),
    h("h3", { class: "gapTop" }, t("afterChange")), lessonArticle({ ...d.data, id: d.lessonId }),
    cur && h("details", { class: "card" }, h("summary", {}, t("beforeChange")), lessonArticle(cur)));
}

// ── 管理：邀請連結 ──
const ROLES = ["viewer", "trainer", "editor"];
function showAdmin() {
  const stop = loading();
  let admins = [], list = null;
  function draw() {
    list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const linkOf = (code) => location.origin + location.pathname + "?i=" + code;
    const roleSel = (inv) => h("select", { onchange: (e) => store.upd(`invites/${inv.id}`, { role: e.target.value }).catch(fail) },
      ROLES.map((v) => h("option", { value: v, selected: inv.role === v }, roleName(v))));
    // 複製時連同提醒一起複製，貼到 LINE 對方一看就知道要留著
    const copy = async (code, name = "") => {
      const url = linkOf(code);
      const msg = t("shareMsg", name) + "\n" + url;
      try { await navigator.clipboard.writeText(msg); notify(t("copied")); }
      catch { notify(t("copyFallback") + "\n" + msg); }
    };
    set(h("section", { class: "card stack" }, h("h3", {}, t("people")),
        h("p", { class: "muted small" }, t("peopleHint")),
        people.length ? h("div", { class: "chips" }, people.map((p) => h("span", { class: "chip" }, p.name,
          h("button", { type: "button", class: "x", "aria-label": t("delInvite"), onclick: async () => { if (await ask(t("confirmDelPerson", p.name), t("delInvite"))) store.del(`people/${p.id}`).catch(fail); } }, "×")))) : null,
        h("form", { class: "add", onsubmit: async (e) => {
          e.preventDefault();
          const nm = e.target.name.value.trim();
          if (!nm || people.some((p) => p.name === nm)) return;
          try { await store.add("people", { name: nm, order: people.length + 1, createdAt: Date.now() }); e.target.reset(); } catch (err) { fail(err); }
        } }, h("input", { name: "name", placeholder: t("personName"), required: true, maxlength: 20 }), h("button", { class: "primary" }, t("add")))),
      h("section", { class: "card stack" }, h("h3", {}, t("newInvite")),
      h("form", { class: "add", onsubmit: async (e) => {
        e.preventDefault();
        const fm = e.target, name = fm.name.value.trim();
        if (!name) return;
        const code = newCode();
        try { await store.set(`invites/${code}`, { name, role: fm.role.value, active: true, createdAt: Date.now() }); fm.reset(); copy(code, name); } catch (err) { fail(err); }
      } }, h("input", { name: "name", placeholder: t("invName"), required: true, maxlength: 20 }),
        h("select", { name: "role" }, ROLES.map((v) => h("option", { value: v }, roleName(v)))),
        h("button", { class: "primary" }, t("add"))),
      h("p", { class: "muted small" }, t("adminHint"))),
      h("section", { class: "card" }, h("h3", {}, t("invites")),
        list.length ? list.map((inv) => h("div", { class: "inv" + (inv.active ? "" : " off") },
          h("b", {}, inv.name), roleSel(inv),
          h("div", { class: "row gap" },
            h("button", { type: "button", onclick: () => copy(inv.id, inv.name), disabled: !inv.active }, t("copy")),
            h("button", { type: "button", onclick: () => store.upd(`invites/${inv.id}`, { active: !inv.active }).catch(fail) }, inv.active ? t("disable") : t("enable")),
            h("button", { type: "button", class: "link", onclick: async () => { if (await ask(t("confirmDelInvite", inv.name), t("delInvite"))) store.del(`invites/${inv.id}`).catch(fail); } }, t("delInvite"))),
          !inv.active && h("small", { class: "muted" }, t("inactive")))) : h("p", { class: "muted" }, t("noInvites"))),
      h("section", { class: "card stack" }, h("h3", {}, t("roleGuide")),
        h("ul", { class: "small" }, ["guideViewer", "guideTrainer", "guideEditor", "guideAdmin"].map((k) => h("li", {}, t(k))))),
      h("section", { class: "card stack" }, h("h3", {}, t("coAdmins")),
        h("p", { class: "muted small" }, t("coAdminHint")),
        h("div", { class: "inv" }, h("b", {}, EDITORS.join(", ")), h("small", { class: "muted" }, t("owner"))),
        // 只有建立者（店用帳號）可以移除其他管理員；其他管理員看不到刪除鍵
        admins.map((a) => h("div", { class: "inv" }, h("b", {}, a.id), isOwner() && a.id !== me.email ? h("button", { type: "button", class: "link", onclick: async () => {
          if (await ask(t("confirmDelAdmin", a.id), t("delInvite"))) store.del(`admins/${a.id}`).catch(fail);
        } }, t("delInvite")) : h("small", { class: "muted" }, t("adminLocked")))),
        h("form", { class: "add", onsubmit: async (e) => {
          e.preventDefault();
          const em = e.target.email.value.trim().toLowerCase();
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return;
          try { await store.set(`admins/${em}`, { addedAt: Date.now(), by: me.name || "" }); e.target.reset(); } catch (err) { fail(err); }
        } }, h("input", { name: "email", type: "email", placeholder: "name@gmail.com", required: true }), h("button", { class: "primary" }, t("add")))));
  }
  const un1 = store.watchCol("admins", (a) => { admins = a; if (list) draw(); }, () => {});
  const un2 = store.watchCol("invites", (l) => { list = l; stop(); draw(); }, (e) => { stop(); set(h("p", {}, e.message)); });
  viewUnsub = () => { un1(); un2(); };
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
  dlg.querySelector("[data-cancel]").onclick = () => { modalDone(); dlg.close(); };
  dlg.querySelector("[data-ok]").onclick = () => {
    if (!drew) return;
    const out = document.createElement("canvas"); out.width = 300; out.height = 120;
    out.getContext("2d").drawImage(cv, 0, 0, 300, 120);
    done(out.toDataURL("image/png")); modalDone(); dlg.close();
  };
  dlg.showModal(); modalOpen(() => dlg.close());
}

// Service Worker 在 index.html 註冊
