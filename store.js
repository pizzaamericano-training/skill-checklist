// 資料層：有 Firebase 設定就用 Firestore，沒有就用示範模式（localStorage）。
import { firebaseConfig, EDITORS } from "./firebase-config.js";
export { EDITORS };

export const DEMO = !firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith("PASTE");

const V = "10.12.2";
const CDN = `https://www.gstatic.com/firebasejs/${V}`;

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export { today };

let impl;

if (DEMO) {
  const KEY = "skill-demo";
  const listeners = new Set();
  const load = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  };
  const save = (all) => {
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch {}
    listeners.forEach((fn) => fn());
  };
  const setPath = (obj, path, val) => {
    const keys = path.split(".");
    let o = obj;
    keys.slice(0, -1).forEach((k) => (o = o[k] = o[k] || {}));
    if (val === null) delete o[keys.at(-1)];
    else o[keys.at(-1)] = val;
  };
  const on = (fn) => { listeners.add(fn); fn(); return () => listeners.delete(fn); };
  impl = {
    onAuth: (cb) => { cb({ email: "示範模式" }); return () => {}; },
    login: async () => {},
    logout: async () => {},
    watchList: (cb) => on(() => cb(Object.entries(load()).map(([id, v]) => ({ id, ...v })))),
    watchStaff: (id, cb) => on(() => { const v = load()[id]; cb(v ? { id, ...v } : null); }),
    addStaff: async (name, startDate) => {
      const all = load();
      const id = Math.random().toString(36).slice(2, 10);
      all[id] = { name, startDate, createdAt: Date.now(), checks: {}, signs: {} };
      save(all);
      return id;
    },
    update: async (id, path, val) => {
      const all = load();
      if (!all[id]) return;
      setPath(all[id], path, val);
      save(all);
    },
    remove: async (id) => { const all = load(); delete all[id]; save(all); },
  };
} else {
  const [{ initializeApp }, fs, au] = await Promise.all([
    import(`${CDN}/firebase-app.js`),
    import(`${CDN}/firebase-firestore.js`),
    import(`${CDN}/firebase-auth.js`),
  ]);
  const app = initializeApp(firebaseConfig);
  const db = fs.getFirestore(app);
  const auth = au.getAuth(app);
  const col = fs.collection(db, "staff");
  impl = {
    onAuth: (cb) => au.onAuthStateChanged(auth, cb),
    login: () => au.signInWithPopup(auth, new au.GoogleAuthProvider()),
    logout: () => au.signOut(auth),
    watchList: (cb, err) =>
      fs.onSnapshot(col, (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }))), err),
    watchStaff: (id, cb, err) =>
      fs.onSnapshot(fs.doc(col, id), (d) => cb(d.exists() ? { id: d.id, ...d.data() } : null), err),
    addStaff: async (name, startDate) => {
      const ref = await fs.addDoc(col, { name, startDate, createdAt: Date.now(), checks: {}, signs: {} });
      return ref.id;
    },
    update: (id, path, val) =>
      fs.updateDoc(fs.doc(col, id), { [path]: val === null ? fs.deleteField() : val }),
    remove: (id) => fs.deleteDoc(fs.doc(col, id)),
  };
}

export const store = impl;
