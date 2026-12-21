# 員工技能確認表 PWA（v2）
## 概述
老美披薩員工訓練網頁：進度確認（打勾＋簽名）、教材（中英、可編輯、照片）、邀請連結權限。純靜態放 GitHub Pages，資料在 Firestore。
## 檔案結構
- index.html / style.css / app.js：畫面與路由（#/ 進度、#/s/<id> 員工、#/learn、#/l/<id> 教材、#/edit/<id>、#/new/<cat>、#/admin）
- i18n.js：介面中英文字
- seed.js：預設教材原稿（只留在本機，不上傳公開 repo；已用瀏覽器一次匯入 Firestore）
- store.js：資料層＋身分（admin=Google 登入且在 EDITORS；其他人=匿名登入＋邀請碼）。網址加 ?demo 為示範模式
- firebase-config.js：Firebase 設定＋EDITORS
- firestore.rules：權限（主控台手動貼上發布）
- items.js：v1 舊檔，已不使用
## 資料格式（改格式必須向下相容）
- staff/{id}: { name, startDate, createdAt, trainer, checks:{ lessonId:{d} }, signs:{ catId:{ staff, trainer, date } } }
- cats/{id}: { zh, en, order }
- lessons/{id}: { cat, order, active, zh:{title, simple, steps[], tips[]}, en:{...}, photos:[jpeg dataURL] }
- invites/{code}: { name, role: viewer|trainer, active, createdAt }
- links/{uid}: { code }
## 建置與交付
無建置。repo pizzaamericano-training/skill-checklist（main 根目錄＝Pages）。上傳方式：GitHub 網頁 upload，用 JS DataTransfer 塞檔案。
## 預設決策
- 照片壓成最長邊 900px JPEG 存在 lesson 文件內，每課最多 6 張（Spark 方案不用開 Storage）
- 「簡單說」欄位＝費曼式白話；英文用店內 skill 表英文用語
- 帶訓人只能改 checks/signs/trainer
## 踩過的坑
- repo 是公開的：店內 SOP、教材內容不可放進 repo，只放 Firestore（有權限保護）
- Firebase 規則編輯器是 CodeMirror 6：用 .cm-content cmView.view.dispatch 設值最穩
- replaceChildren 傳陣列或 null 會變成文字，統一用 set() 過濾
## 恢復：讀本檔 → 讀 todo.md → 接著做
- 影片不存資料庫：教材存 YouTube 不公開／Google 雲端硬碟連結（lessons.videos 陣列），videoEl() 嵌入播放。直接上傳影片需 Firebase Storage＝Blaze 付費方案，未開。
- GitHub 上傳前從 API 取檔要加 `?ref=main&t=時間`，否則可能拿到舊快取版本。
- 權限：viewer / trainer / editor（可編輯教材，修改進 drafts 送審）/ admin（Google 登入：建立者 pizzaamericano.trainingplan@gmail.com 寫在 firebase-config.js 與 firestore.rules；其他管理員存 admins/{email}）。
- 示範模式 onRole 同步回呼 → 用 queueMicrotask 延後，避免 const TDZ 錯誤。
- 改網站檔案後把 sw.js 的 VERSION 加 1。Claude 內建瀏覽器不支援 Service Worker，離線測試用本機 Playwright（context.set_offline）。
- 正式網址 https://pizzaamericano-training.github.io/skill-checklist/ ；repo pizzaamericano-training/skill-checklist（GitHub 組織，擁有者：店用帳號 pizzaamericanotrainingplan-bit 與 kgsd23434-web）。
- 配色取自官網 pizzaamericano.com.tw：--brand #EB4731（頁首、強調）、--green #00491E（文字、主要按鈕）、--bg #FFEDE3。
- 教材 4 大方向（newbie/before/during/after）由本機 regroup.mjs 產生；備份在 backup/（不進 repo）。
