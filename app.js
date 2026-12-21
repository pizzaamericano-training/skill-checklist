import { GROUPS, ALL_ITEMS } from "./items.js";
import { store, DEMO, today, EDITORS } from "./store.js";

const $app = document.getElementById("app");
const $auth = document.getElementById("authBtn");
let user = null;
let signedIn = false;
let unsub = null;

// 小工具：建立元素，文字一律用 textContent
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
const pct = (s) => {
  const done = ALL_ITEMS.filter((id) => s.checks?.[id]).length;
  return { done, total: ALL_ITEMS.length, p: Math.round((done / ALL_ITEMS.length) * 100) };
};
const bar = (p) => h("div", { class: "bar" }, h("i", { style: `width:${p}%` }));
const set = (...kids) => $app.replaceChildren(...kids.flat().filter((k) => k instanceof Node));
// 頁內對話框（取代 alert / confirm，某些環境會擋掉）
function ask(msg, okText = "確定", cancel = true) {
  const d = document.getElementById("askDlg");
  d.querySelector("p").textContent = msg;
  const ok = d.querySelector("[data-yes]"), no = d.querySelector("[data-no]");
  ok.textContent = okText; no.hidden = !cancel;
  return new Promise((res) => {
    ok.onclick = () => { d.close(); res(true); };
    no.onclick = () => { d.close(); res(false); };
    d.oncancel = () => res(false);
    d.showModal();
  });
}
const notify = (msg) => ask(msg, "好", false);
const fail = (e) => notify("儲存失敗：" + (e?.message || e));

if (DEMO) document.getElementById("demo").hidden = false;

store.onAuth((u) => {
  signedIn = !!u;
  user = u && (DEMO || EDITORS.includes(u.email)) ? u : null;
  $auth.textContent = DEMO ? "示範模式" : u ? "登出" : "店長登入";
  route();
});
$auth.onclick = () => {
  if (DEMO) return;
  if (signedIn) store.logout();
  else store.login().then((r) => {
    if (r?.user && !EDITORS.includes(r.user.email)) notify("這個 Google 帳號沒有編輯權限，只能查看。");
  }).catch((e) => { if (e?.code !== "auth/popup-closed-by-user") notify("登入失敗：" + (e?.message || e)); });
};

window.addEventListener("hashchange", route);

function route() {
  if (unsub) { unsub(); unsub = null; }
  const m = location.hash.match(/^#\/s\/(.+)$/);
  if (m) showStaff(decodeURIComponent(m[1]));
  else showList();
}

function loading() {
  $app.replaceChildren(h("p", { class: "muted" }, "載入中…"));
  const t = setTimeout(() => $app.replaceChildren(h("p", { class: "muted" }, "連線比較慢，請稍候或重新整理。")), 10000);
  return () => clearTimeout(t);
}

function showList() {
  const stop = loading();
  unsub = store.watchList((list) => {
    stop();
    list.sort((a, b) => (b.startDate || "").localeCompare(a.startDate || ""));
    const cards = list.map((s) => {
      const { done, total, p } = pct(s);
      return h("a", { class: "card staff", href: `#/s/${encodeURIComponent(s.id)}` },
        h("div", { class: "row" }, h("b", {}, s.name), h("span", { class: "muted" }, `報到 ${s.startDate || "-"}`)),
        bar(p),
        h("div", { class: "row small" }, h("span", {}, `${done} / ${total} 項`), h("span", { class: p === 100 ? "ok" : "" }, p === 100 ? "全部完成" : `${p}%`)));
    });
    const add = user && h("form", { class: "card add", onsubmit: async (e) => {
      e.preventDefault();
      const f = e.target;
      const name = f.name.value.trim();
      if (!name) return;
      try { const id = await store.addStaff(name, f.date.value || today()); location.hash = `#/s/${id}`; } catch (err) { fail(err); }
    } },
      h("b", {}, "新增員工"),
      h("input", { name: "name", placeholder: "姓名", required: true, maxlength: 20 }),
      h("input", { name: "date", type: "date", value: today() }),
      h("button", { class: "primary" }, "新增"));
    set(
      add,
      list.length ? h("div", { class: "list" }, cards) : h("p", { class: "muted" }, "目前還沒有員工資料。"));
  }, (e) => { stop(); $app.replaceChildren(h("p", {}, "讀取失敗：" + e.message)); });
}

function showStaff(id) {
  const stop = loading();
  unsub = store.watchStaff(id, (s) => {
    stop();
    if (!s) { $app.replaceChildren(h("p", {}, "找不到這位員工。"), h("a", { href: "#/" }, "← 回列表")); return; }
    const { done, total, p } = pct(s);
    const edit = !!user;

    const trainer = edit
      ? h("input", { class: "inline", value: s.trainer || "", placeholder: "填寫帶訓人", maxlength: 20,
          onchange: (e) => store.update(id, "trainer", e.target.value.trim()).catch(fail) })
      : h("span", {}, s.trainer || "未指定");

    const groups = GROUPS.map((g) => {
      const gDone = g.items.filter(([iid]) => s.checks?.[iid]).length;
      const sign = s.signs?.[g.id] || {};
      const items = g.items.map(([iid, label]) => {
        const c = s.checks?.[iid];
        return h("label", { class: "item" + (c ? " done" : "") },
          h("input", { type: "checkbox", checked: !!c, disabled: !edit,
            onchange: (e) => store.update(id, `checks.${iid}`, e.target.checked ? { d: today() } : null).catch(fail) }),
          h("span", {}, label),
          c ? h("small", {}, c.d) : null);
      });
      const signBox = (who, title) => h("div", { class: "sig" },
        h("div", { class: "muted small" }, title),
        sign[who] ? h("img", { src: sign[who], alt: title }) : h("div", { class: "sig-empty" }, "尚未簽名"),
        edit && h("button", { type: "button", onclick: () => openSign(title, (url) =>
          store.update(id, `signs.${g.id}.${who}`, url).then(() => store.update(id, `signs.${g.id}.date`, today())).catch(fail)) },
          sign[who] ? "重簽" : "簽名"),
        edit && sign[who] && h("button", { type: "button", class: "link", onclick: async () => {
          if (await ask(`清除${title}？`)) store.update(id, `signs.${g.id}.${who}`, null).catch(fail);
        } }, "清除"));
      return h("section", { class: "card" },
        h("div", { class: "row" }, h("h3", {}, g.title), h("span", { class: gDone === g.items.length ? "ok small" : "muted small" }, `${gDone}/${g.items.length}`)),
        items,
        h("div", { class: "sigs" }, signBox("staff", "員工簽名"), signBox("trainer", "帶訓人簽名")),
        sign.date && h("div", { class: "muted small right" }, `簽名日期 ${sign.date}`));
    });

    set(
      h("a", { href: "#/", class: "back" }, "← 回列表"),
      h("section", { class: "card head" },
        h("h2", {}, s.name),
        h("div", { class: "row small" }, h("span", {}, `報到日 ${s.startDate || "-"}`), h("span", {}, "帶訓人：", trainer)),
        bar(p),
        h("div", { class: "row small" }, h("span", {}, `${done} / ${total} 項`), h("b", {}, `${p}%`))),
      groups,
      edit && h("button", { class: "danger", onclick: async () => {
        if (await ask(`確定刪除「${s.name}」的所有紀錄？刪除後無法復原。`, "刪除")) store.remove(id).then(() => (location.hash = "#/")).catch(fail);
      } }, "刪除這位員工"));
  }, (e) => { stop(); $app.replaceChildren(h("p", {}, "讀取失敗：" + e.message)); });
}

// 簽名板
function openSign(title, done) {
  const dlg = document.getElementById("signDlg");
  const cv = dlg.querySelector("canvas");
  dlg.querySelector("h3").textContent = title;
  const ctx = cv.getContext("2d");
  const W = 600, H = 240;
  cv.width = W; cv.height = H;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#111";
  let drawing = false, drew = false;
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  cv.onpointerdown = (e) => { drawing = true; cv.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.moveTo(...pos(e)); };
  cv.onpointermove = (e) => { if (!drawing) return; ctx.lineTo(...pos(e)); ctx.stroke(); drew = true; };
  cv.onpointerup = cv.onpointercancel = () => (drawing = false);
  dlg.querySelector("[data-clear]").onclick = () => { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H); drew = false; };
  dlg.querySelector("[data-cancel]").onclick = () => dlg.close();
  dlg.querySelector("[data-ok]").onclick = () => {
    if (!drew) return;
    // 縮小存檔，避免資料太大
    const out = document.createElement("canvas");
    out.width = 300; out.height = 120;
    out.getContext("2d").drawImage(cv, 0, 0, 300, 120);
    done(out.toDataURL("image/png"));
    dlg.close();
  };
  dlg.showModal();
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
