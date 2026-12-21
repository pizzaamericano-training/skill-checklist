// 技能確認項目。要增減項目就改這個檔案。
// id 一旦用過就不要改（已打勾的紀錄靠 id 對應），要停用某項就刪掉那一行。
export const GROUPS = [
  {
    id: "d1env",
    title: "第一天：環境與規則",
    items: [
      ["d1-locker", "我的置物櫃和私人物品可以放哪裡"],
      ["d1-toilet", "廁所在哪裡"],
      ["d1-water", "哪裡可以裝水"],
      ["d1-hours", "營業時間和我的上下班時間"],
      ["d1-break", "休息時間和休息地點"],
      ["d1-rules", "打卡、請假、遲到怎麼處理"],
      ["d1-stations", "每個站區的位置"],
      ["d1-safety", "店鋪的安全設施和危險區域"],
      ["d1-ck", "央廚的位置和規定"],
      ["d1-people", "同事的名字，有問題找誰"],
      ["d2-uniform", "服裝儀容：制服、帽子、黑褲、不露腳趾的鞋、指甲齊平、黑口罩、頭髮整齊"],
    ],
  },
  {
    id: "d1prep",
    title: "第一天：基本備料與清潔（做過一次）",
    items: [
      ["d1-dish", "洗碗機使用方式"],
      ["d1-salad", "沙拉備料"],
      ["d1-sauce", "醬料備料"],
      ["d1-garlic", "蒜結備料"],
      ["d1-broc", "青花菜備料"],
      ["d1-table", "擦桌收桌方式"],
    ],
  },
  {
    id: "d2",
    title: "第二天：衛生與開店準備",
    items: [
      ["d2-wash", "正確洗手步驟與洗手時機"],
      ["d2-open", "跟著帶訓人完成一次開店流程"],
      ["d2-refill", "補餐具與紙巾、倒垃圾"],
    ],
  },
  {
    id: "d3",
    title: "第三天：點餐與出餐流程",
    items: [
      ["d3-flow", "說得出一筆訂單從點餐到出餐的順序"],
      ["d3-menu", "認識菜單：披薩種類、尺寸、常見加料"],
      ["d3-togo", "內用與外帶的差別"],
    ],
  },
  {
    id: "d4",
    title: "第四天：站區實作",
    items: [["d4-station", "在帶訓人旁邊獨立完成一個站區"]],
  },
  {
    id: "svc",
    title: "點餐與服務",
    items: [
      ["svc-min", "內用低消規則（看人數、小孩算法）"],
      ["svc-seat", "帶位話術與候位入座規則"],
      ["svc-pay", "結帳提醒與付款方式"],
      ["svc-pack", "外帶包裝與盒子對照"],
      ["svc-phone", "電話點餐與線上點餐"],
      ["svc-faq", "客人常問問題與可調整餐點"],
    ],
  },
  {
    id: "food",
    title: "外場餐點製作",
    items: [
      ["food-broc", "青花菜"],
      ["food-garlic", "蒜結"],
      ["food-redvelvet", "紅絲絨餅乾"],
      ["food-amaretto", "杏仁巧克力餅乾"],
      ["food-tiramisu", "提拉米蘇"],
      ["food-soup", "番茄湯／蘑菇湯"],
      ["food-tray", "大托盤現場清洗流程"],
    ],
  },
  {
    id: "prep",
    title: "備料與前置工作",
    items: [
      ["prep-broc", "洗青花菜"],
      ["prep-chili", "裝辣椒包"],
      ["prep-stracc", "調絲翠"],
      ["prep-pull", "拉絲綢"],
      ["prep-box", "折披薩盒"],
      ["prep-romaine", "洗蘿蔓生菜"],
      ["prep-sauce", "分裝沙拉醬"],
      ["prep-ranch", "牧場沙拉"],
    ],
  },
  {
    id: "close",
    title: "閉店標準",
    items: [
      ["close-dish", "洗碗區"],
      ["close-oven", "烤箱旁架子擺放方式"],
      ["close-cut", "披薩裝飾區擺放"],
      ["close-prep", "備料區（含 20:30 湯冰鎮）"],
      ["close-mop", "掃地拖地（含廁所）"],
      ["close-plant", "澆花規則"],
      ["close-glass", "玻璃"],
      ["close-tools", "擺料區用具"],
      ["close-trash", "包垃圾（6 大 2 小）"],
      ["close-grease", "截油槽清潔"],
    ],
  },
];

export const ALL_ITEMS = GROUPS.flatMap((g) => g.items.map(([id]) => id));
