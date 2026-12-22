// 使用說明：依權限顯示。lv 0＝所有人、1＝帶訓人以上、2＝可編輯教材以上、3＝管理員
export const HELP = {
  zh: [
    { lv: 0, title: "這個網站是什麼", items: [
      "老美披薩的新人訓練教材和技能確認表。",
      "可以看每個工作的步驟、照片、影片，也能看到新人學到哪裡。",
    ] },
    { lv: 0, title: "看教材", items: [
      "按下面的「教材」，點分類裡的項目，就能看到步驟、小提醒、照片和影片。",
      "照片點一下會放大，按手機的返回鍵就關掉。",
      "影片直接在頁面上播放，不用跳到 YouTube。",
    ] },
    { lv: 0, title: "看訓練進度", items: [
      "按下面的「訓練進度」，點新人的名字。",
      "點一個流程會展開每個步驟；打勾的步驟旁邊會寫是誰教的、哪一天。",
    ] },
    { lv: 0, title: "字體和語言", items: [
      "右上角「⋯」→ A－／A＋ 調整字的大小。",
      "右上角「⋯」→「English／中文」切換語言。",
    ] },
    { lv: 0, title: "你的專屬連結（很重要）", items: [
      "每個人的連結都不一樣，請在 LINE 把邀請訊息「釘選」或「收藏」起來。",
      "換手機、或清除瀏覽器的 Cookie／網站資料後，要再點一次這個連結才進得來。（只清瀏覽紀錄沒關係。）",
      "右上角「⋯」→「我的連結」可以隨時再複製一次。",
      "如果打開看到「需要邀請連結」，把原本的連結整段貼進輸入框，按「進入」就能回來。",
    ] },
    { lv: 0, title: "加到手機主畫面", items: [
      "用 Chrome 打開網站 → 右上角「⋮」→「加到主畫面」，之後就像 App 一樣點開。",
      "沒有網路時，也能看上次存下的內容。",
    ] },

    { lv: 1, title: "幫新人打勾", items: [
      "訓練進度 → 點新人 → 點流程展開步驟。",
      "新人學會哪一步，就勾哪一格，再選「是誰教的」（老師的名字）。學員會自動是這位新人。",
      "勾錯了：再按一次那一格，確認後就會取消。",
      "老師名單裡沒有你的名字，請管理員到「管理」頁加入。",
    ] },
    { lv: 1, title: "帶訓的順序", items: [
      "先讓新人看教材 → 你示範一次 → 讓他自己做一次 → 確定會了才打勾。",
      "點流程最下面的「看教材 ›」可以直接打開那一課。",
    ] },

    { lv: 2, title: "修改教材", items: [
      "教材 → 點項目 → 右下角「編輯」。",
      "改完按「送出審核」，要等管理員核准後才會正式更新；在那之前大家看到的還是舊的。",
      "下面的「我的送審」可以看到等待中、被退回的修改和退回原因，可以重新修改或刪除。",
    ] },
    { lv: 2, title: "寫步驟", items: [
      "一格寫一個步驟，會自動編號：步驟 1、步驟 2…",
      "按「＋ 新增步驟」，或在一格裡按 Enter，就會出現下一格。",
      "↑↓ 調整順序，✕ 刪除這一格。",
      "一次貼上好幾行文字，會自動拆成好幾個步驟。",
      "每一個步驟就是新人頁上的一格打勾，寫得越細，新人學得越清楚。",
    ] },
    { lv: 2, title: "照片和影片", items: [
      "照片：按「＋ 加照片」，每個流程最多 12 張，照片下面可以寫說明。",
      "影片：按「▶ 上傳到 YouTube」，瀏覽權限選「不公開」，再把連結貼到影片欄。",
      "影片請用店用帳號上傳，交接時才不會跟著個人帳號消失。",
    ] },

    { lv: 3, title: "邀請同事", items: [
      "管理 → 新增邀請 → 輸入名字、選權限 → 新增。",
      "會自動複製「連結＋說明」，直接貼到 LINE 傳給他。",
      "權限：只能看／帶訓人（可以打勾）／可編輯教材（改了要審核）／管理員。",
    ] },
    { lv: 3, title: "改權限、停用連結", items: [
      "管理 → 邀請連結：用下拉選單改權限，馬上生效，連結不用換。",
      "按「停用」後，那條連結立刻不能用（可以再啟用）。有人離職就停用他的連結。",
    ] },
    { lv: 3, title: "老師名單和新人", items: [
      "管理 → 老師名單：加入或移除會帶新人的同事。移除名字不會影響已經勾過的紀錄。",
      "訓練進度 → 新增員工：輸入名字和報到日。",
      "刪除新人會連他的紀錄一起刪掉，無法復原，請小心。",
    ] },
    { lv: 3, title: "審核", items: [
      "下面的「審核」→ 點「預覽」看修改的內容。",
      "按「核准」立刻更新；按「退回」要寫原因，編輯的人會看到。",
      "管理員自己改教材，按儲存就直接生效，不用審核。",
    ] },
    { lv: 3, title: "分類和排序", items: [
      "教材頁上方「＋ 新增分類」，分類右邊「編輯」可以改名稱和排序。",
      "排序填數字，越小越前面；可以填 1.5 插在 1 和 2 中間。",
      "不要的流程請在編輯頁取消勾選「啟用」把它隱藏，不要刪，紀錄才不會不見。",
    ] },
    { lv: 3, title: "管理員登入", items: [
      "右上角「⋯」→「管理員登入」。",
      "請用 Chrome 打開網站再登入，不要在 LINE 或 Claude 等 App 裡面直接開，Google 會擋。",
    ] },
    { lv: 3, title: "交接一定要知道", items: [
      "網站的主人是店用帳號 pizzaamericano.trainingplan@gmail.com，請把密碼和 Google 備用碼交給老闆保管。",
      "店用 Gmail、GitHub 組織 pizzaamericano-training、Firebase 專案 skill-checklist 這三個絕對不能刪，刪了整個網站會停擺。",
      "刪掉的照片會在 14 天後自動清除。",
    ] },
  ],
  en: [
    { lv: 0, title: "What this site is", items: ["Pizza Americano's training lessons and skills checklist for new staff.", "See each task's steps, photos and videos, and how far each new hire has got."] },
    { lv: 0, title: "Lessons", items: ["Tap Training at the bottom, then a lesson to see its steps, tips, photos and videos.", "Tap a photo to enlarge it; press Back to close.", "Videos play right on the page."] },
    { lv: 0, title: "Progress", items: ["Tap Progress, then a new hire's name.", "Tap a lesson to see each step; ticked steps show who taught it and when."] },
    { lv: 0, title: "Text size and language", items: ["Top right ⋯ → A－ / A＋ to change the text size.", "Top right ⋯ → English / 中文 to switch language."] },
    { lv: 0, title: "Your personal link (important)", items: ["Everyone's link is different. Pin or save the invite message in LINE.", "After a new phone or clearing browser cookies/site data, tap the link again. (Clearing history only is fine.)", "⋯ → My link copies it again any time.", "If you see \"You need an invite link\", paste your link into the box and tap Open."] },
    { lv: 0, title: "Add to home screen", items: ["In Chrome: ⋮ → Add to Home screen, then open it like an app.", "Works offline with the last saved content."] },
    { lv: 1, title: "Ticking steps", items: ["Progress → new hire → tap a lesson.", "Tick each step they have learned, then pick who taught it.", "Ticked by mistake? Tap it again and confirm.", "Not in the trainer list? Ask an admin to add you."] },
    { lv: 1, title: "How to train", items: ["Lesson first → you demonstrate → they try → tick only when they can do it.", "\"Open lesson ›\" at the bottom of each lesson opens it."] },
    { lv: 2, title: "Editing lessons", items: ["Lessons → open one → Edit.", "Tap Submit for review; changes go live after an admin approves.", "\"My submissions\" shows pending and returned changes with the reason."] },
    { lv: 2, title: "Writing steps", items: ["One step per box, numbered automatically.", "\"+ Add a step\" or Enter adds the next box.", "↑↓ to reorder, ✕ to delete.", "Pasting several lines splits them into steps.", "Each step is one tick on the progress page."] },
    { lv: 2, title: "Photos and videos", items: ["Photos: + Add photo, up to 12, with a caption under each.", "Videos: ▶ Upload to YouTube, set Unlisted, paste the link.", "Upload with the store account."] },
    { lv: 3, title: "Inviting staff", items: ["Admin → New invite → name and access → Add.", "The link and a note are copied; paste them into LINE."] },
    { lv: 3, title: "Access and turning off links", items: ["Change access from the dropdown; it applies immediately.", "Turn off a link when someone leaves."] },
    { lv: 3, title: "Trainers and new hires", items: ["Admin → Trainer list: add or remove trainers.", "Progress → Add staff. Deleting a new hire deletes their records for good."] },
    { lv: 3, title: "Review", items: ["Review → Preview → Approve or Return with a reason.", "Admins' own edits go live immediately."] },
    { lv: 3, title: "Sections and order", items: ["Order: smaller numbers first; 1.5 goes between 1 and 2.", "Hide lessons you don't need instead of deleting them."] },
    { lv: 3, title: "Admin sign-in", items: ["⋯ → Admin sign-in, in Chrome (not inside LINE or other apps)."] },
    { lv: 3, title: "Handover", items: ["The site belongs to pizzaamericano.trainingplan@gmail.com; give the password and backup codes to the owner.", "Never delete the store Gmail, the GitHub organization or the Firebase project.", "Deleted photos are removed automatically after 14 days."] },
  ],
};
