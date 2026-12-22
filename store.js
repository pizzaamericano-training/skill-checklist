// 資料層：Firestore（正式）或示範模式（網址加 ?demo，資料只存在這台裝置）。
import { firebaseConfig, EDITORS } from "./firebase-config.js";

const params = new URLSearchParams(location.search);
export const DEMO = firebaseConfig.apiKey.startsWith("PASTE") || params.has("demo");

// 邀請碼：網址 ?i=xxxx → 記在這台裝置，然後從網址拿掉
const urlCode = params.get("i");
if (urlCode) {
  try { localStorage.setItem("inviteCode", urlCode); } catch {}
  params.delete("i");
  const q = params.toString();
  history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash);
}
const inviteCode = () => { try { return localStorage.getItem("inviteCode") || urlCode; } catch { return urlCode; } };

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 20);

let impl;

if (DEMO) {
  const KEY = "skill-demo-v2";
  const subs = new Set();
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  let db = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} subs.forEach((f) => f()); };
  const split = (p) => p.split("/");
  const setPath = (o, path, v) => {
    const ks = path.split(".");
    ks.slice(0, -1).forEach((k) => (o = o[k] = o[k] || {}));
    if (v === null) delete o[ks.at(-1)]; else o[ks.at(-1)] = v;
  };
  const on = (fn) => { subs.add(fn); fn(); return () => subs.delete(fn); };
  const role = params.get("role") || "admin";
  impl = {
    onRole: (cb) => { cb({ role, name: "示範", uid: "demo" }); return () => {}; },
    watchWhere: (c, k, v, cb) => on(() => cb(Object.entries(db[c] || {}).map(([id, x]) => ({ id, ...x })).filter((x) => x[k] === v))),
    loginAdmin: async () => {}, logout: async () => {},
    watchCol: (c, cb) => on(() => cb(Object.entries(db[c] || {}).map(([id, v]) => ({ id, ...v })))),
    watchDoc: (p, cb) => on(() => { const [c, id] = split(p); const v = db[c]?.[id]; cb(v ? { id, ...v } : null); }),
    list: async (c) => Object.entries(db[c] || {}).map(([id, v]) => ({ id, ...v })),
    get: async (p) => { const [c, id] = split(p); const v = db[c]?.[id]; return v ? { id, ...v } : null; },
    add: async (c, data) => { const id = newCode().slice(0, 10); (db[c] ||= {})[id] = data; save(); return id; },
    set: async (p, data) => { const [c, id] = split(p); (db[c] ||= {})[id] = { ...(db[c][id] || {}), ...data }; save(); },
    upd: async (p, obj) => { const [c, id] = split(p); const d = db[c]?.[id]; if (!d) return; for (const [k, v] of Object.entries(obj)) setPath(d, k, v); save(); },
    del: async (p) => { const [c, id] = split(p); delete db[c]?.[id]; save(); },
    batchSet: async (items) => { for (const [p, data] of items) { const [c, id] = split(p); (db[c] ||= {})[id] = data; } save(); },
  };
} else {
  const CDN = "https://www.gstatic.com/firebasejs/10.12.2";
  const [{ initializeApp }, fs, au] = await Promise.all([
    import(`${CDN}/firebase-app.js`), import(`${CDN}/firebase-firestore.js`), import(`${CDN}/firebase-auth.js`),
  ]);
  const app = initializeApp(firebaseConfig);
  // 資料存一份在手機裡：第二次打開幾乎秒開，沒網路也看得到
  let db;
  try { db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) }); }
  catch { db = fs.getFirestore(app); }
  const onErr = (e) => { console.warn(e); dispatchEvent(new CustomEvent("store-error", { detail: e })); };
  const auth = au.getAuth(app);
  const ref = (p) => fs.doc(db, ...p.split("/"));
  const snapList = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
  impl = {
    onRole: (cb) => {
      let stop = null;
      return au.onAuthStateChanged(auth, async (u) => {
        if (stop) { stop(); stop = null; }
        if (!u) {
          if (inviteCode()) au.signInAnonymously(auth).catch(() => cb({ role: "none", reason: "error" }));
          else cb({ role: "none" });
          return;
        }
        if (!u.isAnonymous) {
          const email = (u.email || "").toLowerCase();
          let ok = EDITORS.includes(email);
          if (!ok) { try { ok = (await fs.getDoc(ref(`admins/${email}`))).exists(); } catch {} }
          cb(ok ? { role: "admin", name: u.displayName || u.email, uid: u.uid, email } : { role: "none", reason: "notAdmin", email: u.email });
          return;
        }
        const code = inviteCode();
        if (!code) { cb({ role: "none" }); return; }
        try { await fs.setDoc(ref(`links/${u.uid}`), { code }); } catch { cb({ role: "none", reason: "badLink" }); return; }
        stop = fs.onSnapshot(ref(`invites/${code}`),
          (s) => { const d = s.data(); cb(d && d.active ? { role: d.role, name: d.name, uid: u.uid } : { role: "none", reason: "badLink" }); },
          () => cb({ role: "none", reason: "badLink" }));
      });
    },
    loginAdmin: () => { const p = new au.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" }); return au.signInWithPopup(auth, p); }, // 每次都讓人選帳號
    logout: () => au.signOut(auth),
    watchCol: (c, cb, err) => fs.onSnapshot(fs.collection(db, c), (s) => cb(snapList(s)), err || onErr),
    watchWhere: (c, k, v, cb, err) => fs.onSnapshot(fs.query(fs.collection(db, c), fs.where(k, "==", v)), (s) => cb(snapList(s)), err || onErr),
    watchDoc: (p, cb, err) => fs.onSnapshot(ref(p), (d) => cb(d.exists() ? { id: d.id, ...d.data() } : null), err || onErr),
    list: async (c) => snapList(await fs.getDocs(fs.collection(db, c))),
    get: async (p) => { const d = await fs.getDoc(ref(p)); return d.exists() ? { id: d.id, ...d.data() } : null; },
    add: async (c, data) => (await fs.addDoc(fs.collection(db, c), data)).id,
    set: (p, data) => fs.setDoc(ref(p), data, { merge: true }),
    upd: (p, obj) => fs.updateDoc(ref(p), Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, v === null ? fs.deleteField() : v]))),
    del: (p) => fs.deleteDoc(ref(p)),
    batchSet: async (items) => {
      for (let i = 0; i < items.length; i += 400) {
        const b = fs.writeBatch(db);
        items.slice(i, i + 400).forEach(([p, data]) => b.set(ref(p), data));
        await b.commit();
      }
    },
  };
}

export const store = impl;
export { EDITORS };
