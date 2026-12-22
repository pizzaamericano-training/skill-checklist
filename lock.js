// 指紋鎖（每支手機自己開關）：用手機內建的指紋／臉部辨識（WebAuthn）
// 只是這支手機的畫面鎖，資料權限仍由 Firebase 登入控制。
const KEY = "bioLock";          // 存這支手機的憑證 id
const AWAY_MS = 60 * 1000;      // 離開超過 1 分鐘再回來就重新上鎖

const S = {
  zh: { on: "🔒 指紋鎖：開", off: "🔓 指紋鎖：關", title: "已上鎖", unlock: "用指紋解鎖", help: "按下按鈕，用指紋、臉部或手機螢幕鎖解開。",
    noSupport: "這支手機或瀏覽器不支援指紋鎖。請確認手機已設定指紋或臉部辨識，並用 Chrome 開啟。",
    enabled: "指紋鎖已開啟。之後打開 App、或離開超過 1 分鐘回來，都要先按指紋。",
    disabled: "指紋鎖已關閉。", failed: "沒有完成辨識，請再試一次。",
    stuck: "解不開？", stuckMsg: "如果指紋一直失敗，可以在手機的 Chrome「設定 → 網站設定 → 所有網站」找到這個網站，按「清除資料」。指紋鎖就會解除，但需要重新點邀請連結或重新登入，打勾紀錄不會不見。" },
  en: { on: "🔒 Fingerprint lock: On", off: "🔓 Fingerprint lock: Off", title: "Locked", unlock: "Unlock with fingerprint", help: "Tap the button and use your fingerprint, face or phone screen lock.",
    noSupport: "This phone or browser doesn't support fingerprint lock. Make sure fingerprint or face unlock is set up, and use Chrome.",
    enabled: "Fingerprint lock is on. You'll need your fingerprint when opening the app or coming back after 1 minute.",
    disabled: "Fingerprint lock is off.", failed: "Not verified. Please try again.",
    stuck: "Can't unlock?", stuckMsg: "If your fingerprint keeps failing, open Chrome Settings → Site settings → All sites, find this site and tap Clear data. The lock will be removed; you'll need to open your invite link or sign in again. Your checklist records stay safe." },
};
const L = () => { try { return localStorage.getItem("lang") === "en" ? S.en : S.zh; } catch { return S.zh; } };
const get = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } };
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const lockOn = () => !!get();
export const lockLabel = () => (lockOn() ? L().on : L().off);

async function supported() {
  try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); }
  catch { return false; }
}

// 讓手機跳出指紋辨識；成功回傳 true
async function verify() {
  const id = get(); if (!id) return true;
  try {
    await navigator.credentials.get({ publicKey: {
      challenge: rand(32), timeout: 60000, userVerification: "required",
      allowCredentials: [{ type: "public-key", id: unb64(id), transports: ["internal"] }],
    } });
    return true;
  } catch { return false; }
}

// 開關（notify 由 app.js 傳進來，顯示訊息用）
export async function toggleLock(notify) {
  const s = L();
  if (lockOn()) {
    if (!(await verify())) { await notify(s.failed); return; }
    try { localStorage.removeItem(KEY); } catch {}
    await notify(s.disabled); return;
  }
  if (!(await supported())) { await notify(s.noSupport); return; }
  try {
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: rand(32), timeout: 60000,
      rp: { name: "員工技能確認表" },
      user: { id: rand(16), name: "skill-checklist", displayName: "員工技能確認表" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
      attestation: "none",
    } });
    localStorage.setItem(KEY, b64(cred.rawId));
    await notify(s.enabled);
  } catch { await notify(s.failed); }
}

// 鎖定畫面
let shown = false;
function showLock() {
  if (shown || !lockOn()) return;
  shown = true;
  const s = L();
  const box = document.createElement("div");
  box.id = "bioLock"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
  box.innerHTML = `<div class="lockcard"><div class="lockicon" aria-hidden="true">🔒</div><h2></h2><p class="muted"></p>
    <button class="primary" type="button" data-go></button><button class="linkbtn" type="button" data-help></button><p class="lockmsg" role="status"></p></div>`;
  box.querySelector("h2").textContent = s.title;
  box.querySelector("p.muted").textContent = s.help;
  const go = box.querySelector("[data-go]"), msg = box.querySelector(".lockmsg");
  go.textContent = s.unlock;
  box.querySelector("[data-help]").textContent = s.stuck;
  box.querySelector("[data-help]").onclick = () => { msg.textContent = s.stuckMsg; };
  go.onclick = async () => {
    go.disabled = true; msg.textContent = "";
    if (await verify()) { box.remove(); shown = false; document.documentElement.classList.remove("locked"); }
    else msg.textContent = s.failed;
    go.disabled = false;
  };
  document.documentElement.classList.add("locked");
  document.body.appendChild(box);
  go.focus();
}

export function initLock() {
  showLock();
  let away = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) away = Date.now();
    else if (away && Date.now() - away > AWAY_MS) showLock();
  });
}
