// Firebase 設定（公開沒關係，資料安全靠 Firestore 規則）
export const firebaseConfig = {
  apiKey: "AIzaSyABY9Th30I7Kdw60C2shNutFaTb466hPAs",
  authDomain: "skill-checklist-17c72.firebaseapp.com",
  projectId: "skill-checklist-17c72",
  storageBucket: "skill-checklist-17c72.firebasestorage.app",
  messagingSenderId: "306188950764",
  appId: "1:306188950764:web:d09516606c02cc1379d9c9",
};

// 可以打勾、簽名、新增員工的 Google 帳號（要同時加進 Firestore 規則）
export const EDITORS = ["pizzaamericano.trainingplan@gmail.com"]; // 建立者（店用帳號，不能在網頁上移除）。其他管理員在網頁「管理」頁新增。
