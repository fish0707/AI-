# 旅行社官方網站

前台展示站加後台內容管理系統（CMS）。旅客可以瀏覽行程、看團期與價格、送出報名或客製包團需求；業主在後台自行管理行程、團期、文章、公司資訊和詢問單。

- **前台**：Next.js 16（伺服器端渲染，對 SEO 友善）
- **後台**：Payload CMS 3（中文介面，網址 `/admin`）
- **主機**：Cloudflare Workers，資料庫 D1，圖片與 PDF 存在 R2

> 第一版不含線上付款。旅客送出報名後由業務聯繫收款。之後要加綠界金流時，可以沿用同一套架構。

## 功能

| 區塊 | 內容 |
|---|---|
| 首頁 | 主視覺輪播、行程搜尋、四種商品分類、精選行程、熱門目的地、品牌故事、服務特色、客製包團入口、旅遊誌 |
| 行程列表 `/tours` | 依類型、區域、目的地、出發月份、天數、關鍵字篩選；依出發日或價格排序；分頁 |
| 行程詳情 `/tours/[slug]` | 特色、團期表（狀態、剩餘位數、大人／兒童價、單人房差、訂金）、每日行程、費用包含與不含、注意事項、PDF、相關行程；手機版底部固定報名列 |
| 報名與詢問 `/inquiry` | 從團期帶入日期；表單驗證、個資同意紀錄、防機器人（honeypot、同 IP 限流，可選 Cloudflare Turnstile） |
| 客製包團 `/custom` | 目的地、時間、天數、預算、人數、公司名稱 |
| 其他 | 目的地、旅遊誌、靜態頁（關於我們、隱私權、定型化契約、取消退費）、sitemap.xml、robots.txt、結構化資料（TravelAgency、TouristTrip、Offer、Breadcrumb） |
| 後台 | 行程、目的地、詢問單（狀態、負責業務、內部備註）、文章、靜態頁、圖片、帳號；公司與網站設定（品牌色、Logo、執照字號、品保編號、聯絡方式、社群）；首頁設定 |

### 後台角色

| 角色 | 可以做的事 |
|---|---|
| 管理員 | 全部，包含建立帳號與刪除詢問單 |
| 內容編輯 | 行程、目的地、文章、頁面、網站設定 |
| 業務 | 查看與處理詢問單 |

### 四種商品類型
`團體旅遊`、`自由行`、`客製包團`、`精選合作行程`（代售同業團）。代售時可在後台填「合作旅行社」，這個欄位只有後台看得到，不會出現在前台或 API。

## 本機開發

需要 Node.js 22 以上。

```bash
npm install
cp .env.example .env              # 填入 PAYLOAD_SECRET（可用 openssl rand -hex 32 產生）
npm run migrate                   # 在本機 D1 建立資料表
SEED_ADMIN_PASSWORD=自訂密碼 npm run seed   # 匯入範例資料與管理員 admin@example.com
npm run dev                       # http://localhost:3000，後台 http://localhost:3000/admin
```

修改資料結構（`src/collections`、`src/globals`）之後：

```bash
npx payload migrate:create 說明名稱   # 例：add_tour_video
npm run migrate
npm run generate:types
```

本專案關閉了開發模式的自動同步資料表（`push: false`），本機和正式環境一律用 migration 更新，避免兩邊結構不一致。

## 部署到 Cloudflare

**需要 Workers 付費方案（每月 US$5）**，因為 Payload 打包後超過免費方案的 Worker 大小上限。

1. 登入 Cloudflare
   ```bash
   npx wrangler login
   ```
2. 建立資料庫與儲存空間
   ```bash
   npx wrangler d1 create travel-site
   npx wrangler r2 bucket create travel-site-media
   ```
   把第一個指令回傳的 `database_id` 填進 `wrangler.jsonc` 的 `d1_databases[0].database_id`。
3. 設定密鑰
   ```bash
   npx wrangler secret put PAYLOAD_SECRET     # 一組長亂數，與本機不同
   ```
4. 設定網址：在 `wrangler.jsonc` 加入
   ```jsonc
   "vars": { "NEXT_PUBLIC_SITE_URL": "https://www.你的網域.com.tw" }
   ```
   建置時也需要這個值，請同時寫進 `.env`。
5. 部署（會先執行資料庫 migration 再上傳程式）
   ```bash
   npm run deploy
   ```
6. 開啟 `https://你的網址/admin` 建立第一個管理員帳號。正式環境不要執行 seed。
7. 在 Cloudflare 後台 Workers → travel-site → Settings → Domains 綁定自訂網域。

### 選用功能

| 功能 | 設定 |
|---|---|
| 防機器人 Turnstile | 在 Cloudflare 建立 Turnstile 網站。`NEXT_PUBLIC_TURNSTILE_SITE_KEY` 寫進 `.env`（建置時使用），`TURNSTILE_SECRET_KEY` 用 `wrangler secret put` 設定 |
| 新詢問單 Email 通知 | 申請 [Resend](https://resend.com) 並驗證寄件網域，設定 `RESEND_API_KEY`（secret）與 `NOTIFY_FROM_EMAIL`（vars），收件人在後台「公司與網站設定 → 通知」填寫 |
| 新詢問單 LINE 通知 | 建立 LINE 官方帳號的 Messaging API channel，設定 `LINE_CHANNEL_ACCESS_TOKEN`（secret），以及 `LINE_NOTIFY_TO`（接收通知的使用者或群組 ID） |

沒有設定的通知管道會自動略過，不影響表單送出。

## 上線前業主要提供或確認

- [ ] 公司全名、旅行業執照字號（交觀甲／乙字第○○號）、品保協會會員編號、統一編號、代表人
- [ ] 履約保證保險與責任保險的保額與保險公司
- [ ] Logo、品牌主色與強調色、品牌故事、品牌形象照
- [ ] 電話、傳真、Email、地址、營業時間、LINE 官方帳號、Facebook、Instagram
- [ ] 行程資料與照片（照片建議寬 1600px 以上、JPG 或 WebP）
- [ ] 審閱「個人資料蒐集告知事項」「旅遊定型化契約」「取消與退費規定」三頁，seed 匯入的只是草稿
- [ ] 網域名稱，並將 DNS 轉到 Cloudflare

## 專案結構

```
src/
  app/(frontend)/     前台頁面、樣式、表單 server action
  app/(payload)/      後台與 API（Payload 自動產生）
  collections/        資料表：Tours、Destinations、Inquiries、Articles、Pages、Media、Users
  globals/            網站設定、首頁設定
  components/         前台元件
  lib/                資料存取、格式化、表單驗證、通知
  migrations/         資料庫 migration
  seed/               範例資料
```
