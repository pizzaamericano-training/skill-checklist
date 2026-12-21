# 員工技能確認表

網址：https://kgsd23434-web.github.io/skill-checklist/

- 任何人有網址都能看進度，不用登入。
- 右上角「店長登入」用 Google 帳號 kgsd23434@gmail.com 登入後，才能新增員工、打勾、簽名。
- 手機用 Chrome 打開 → 右上選單 →「加到主畫面」，就像 App 一樣。

## 要改的時候

- 改確認項目：編輯 `items.js`。已經用過的項目 id 不要改。
- 多加一位可以編輯的人：在 `firebase-config.js` 的 EDITORS 加上他的 Gmail，
  同時到 Firebase 主控台「Firestore → 規則」把同一個 Gmail 加進清單並發布。

Firebase 專案：skill-checklist-17c72
