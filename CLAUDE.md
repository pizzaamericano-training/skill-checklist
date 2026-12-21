# 員工技能確認表 PWA
## 概述
老美披薩員工技能確認表網頁。有網址可看進度；店長（Google 登入，EDITORS 名單）可打勾、簽名、新增/刪除員工。純靜態，放 GitHub Pages。
## 檔案結構
- index.html / style.css / app.js：畫面與路由（#/ 列表、#/s/<id> 員工頁）
- items.js：確認項目（分組，id 不可改）
- store.js：資料層，Firestore 或示範模式（localStorage）
- firebase-config.js：Firebase 設定＋EDITORS；apiKey 為 PASTE 開頭 = 示範模式
- firestore.rules：讀公開，寫限 email 名單
- sw.js / manifest.webmanifest / icon.svg：PWA
## 資料格式（改格式必須向下相容）
Firestore `staff/{id}`：{ name, startDate:"YYYY-MM-DD", createdAt, trainer, checks:{ itemId:{d} }, signs:{ groupId:{ staff:dataURL, trainer:dataURL, date } } }
## 建置與交付
無建置。repo kgsd23434-web/skill-checklist，Pages 從 main 根目錄發布。Firebase 專案 skill-checklist-17c72（Firestore asia-east1、Google 登入）。
## 預設決策
- Firebase SDK 10.12.2（gstatic CDN）
- 簽名存 300x120 PNG dataURL 在文件內（每張約數 KB）
- 打勾只記日期；帶訓人以員工層級欄位 trainer 記錄
## 踩過的坑
- artifact 預覽環境擋 alert/confirm，改用頁內 dialog
- replaceChildren 傳陣列或 null 會變成文字，統一用 set() 過濾
## 恢復：讀本檔 → 讀 todo.md → 接著做
