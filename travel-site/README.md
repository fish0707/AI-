# 旅行社官方網站（免費方案）

前台展示站＋內容後台＋詢問單，部署在 **Cloudflare Workers 免費方案**，不需要每月付費。

| 部分 | 做法 | 費用 |
| --- | --- | --- |
| 網站頁面 | Next.js 靜態輸出（`out/`），由 Workers Static Assets 提供 | 免費、不計流量 |
| 內容後台 `/admin` | [Sveltia CMS](https://sveltiacms.app/)：編輯 `content/` 的 JSON 檔，儲存時 commit 到 GitHub | 免費 |
| 自動更新網站 | Cloudflare Workers Builds：GitHub 有新 commit 就重新建置部署 | 免費額度內 |
| 詢問單 | Worker `POST /api/inquiry` 存進 D1（SQLite） | 免費額度內 |
| 查看詢問單 | `/staff/inquiries`（密碼保護），可下載 Excel（CSV） | 免費 |

> 免費方案的 Worker 單次請求 CPU 10ms、每日 10 萬次請求；這個 Worker 只處理表單與員工頁，一般旅行社流量遠低於此。網頁本身走靜態檔案，不算請求數。

## 目前部署

| 項目 | 值 |
| --- | --- |
| 網址 | https://quanhan.travel-site.workers.dev |
| Cloudflare 帳號 | 全航 |
| Worker 名稱 | `quanhan`（須與 `wrangler.jsonc` 的 `name` 相同） |
| D1 資料庫 | `travel-site` |
| 自動部署 | Workers Builds，分支 `claude/eager-curie-421v88`，Path `travel-site` |
| 網址設定 | `.env.production` 的 `NEXT_PUBLIC_SITE_URL` |

## 功能

- 首頁：輪播、搜尋（目的地／月份／關鍵字）、四種商品入口、精選行程、熱門目的地、品牌故事、服務承諾、旅遊誌
- 國外旅遊 `/overseas`、國內旅遊 `/domestic`、全部行程 `/tours`：依出發地、地區／目的地、出發日期區間、預算、可報名、保證出團、類型、天數、關鍵字篩選，排序與分頁（網址可分享）。國內外依目的地的「地區」區分，國內再依「國內分區」分北中南東與離島（`src/lib/tourFilter.ts`）
- 行程頁：特色、梯次價格與機位、每日行程、費用包含／不含、注意事項、PDF、TouristTrip 結構化資料（SEO）
- 同業分站（`src/lib/partners.ts`）：後台「網站設定 → 同業分站」填入分站連結後，國外旅遊與全部行程的搜尋結果下方會出現「更多出團行程」，沒填就不顯示
  - 可樂分站 `*.agenttour.com.tw`：連結必須含全航自己的 `LinkParams` 代碼，會帶入地區、出發地、日期、團體／自由行、保證出團。少了代碼會被導回首頁，所以只當一般連結處理
  - 雄獅分站 `*.tourcenter.com.tw`：只能連到各地區頁，不帶搜尋條件。地區路徑取自其他同業的分站，拿到全航的分站後要再核對
  - 其他網址：當一般連結
  - 目的地的「同業分站地區」決定按鈕開到哪一區；行程的「分站行程連結」會把主要按鈕改成「查看機位與報名」
- 報名詢問 `/inquiry`、客製包團 `/custom`：表單驗證、防機器人（honeypot、同 IP 10 分鐘 5 次、可選 Turnstile）、個資同意
- 客製包團頁列出自家行程（類型「客製包團」），「我想調整這個行程」會把行程帶入表單；沒有上架行程時只顯示表單
- 旅遊誌顯示 YouTube 最新影片：後台「網站設定」填 `youtubeUrl` 即可，Worker 每小時由頻道 RSS 更新到 D1（`worker/youtube.ts`），不需金鑰
- 新詢問通知：Email（Resend）與 LINE 官方帳號推播，皆為選用
- 品牌設定：品牌名、Logo、主色／強調色、品牌故事，全站自動套用
- 旅行業法規資訊：執照字號、品保會員編號、履約保證保險、定型化契約與個資告知頁
- 已過期的出發日會在瀏覽器端自動隱藏（網站不用每天重建）

四種商品類型：團體旅遊（`group`）、客製包團（`custom`）、精選合作行程／代售同業（`partner`，同業名稱只存在後台不會顯示）、自由行（`fit`）。

## 專案結構

```
content/              網站內容（JSON），由 /admin 編輯
  settings.json       品牌與公司資料
  homepage.json       首頁輪播、精選行程、服務承諾
  tours/ destinations/ articles/ pages/   每個檔案一筆，檔名就是網址
public/admin/         Sveltia CMS（index.html、config.yml）
public/uploads/       後台上傳的圖片（自動轉 WebP）
src/app/              Next.js 頁面（全部靜態輸出）
src/lib/content.ts    讀取 content/ 的函式
worker/index.ts       Cloudflare Worker：詢問單 API、影片 API 與員工頁
worker/youtube.ts     YouTube 最新影片同步
migrations/           D1 資料表
wrangler.jsonc        Cloudflare 設定
```

## 本機開發

```bash
npm install
npm run dev                      # http://localhost:3000 （只有頁面，表單送不出）

# 要測表單與員工頁：
cp .dev.vars.example .dev.vars   # 設定 STAFF_PASSWORD
npm run db:migrate:local
npm run preview                  # 建置後以 wrangler dev 執行 http://localhost:8787
npm run typecheck
```

## 部署到 Cloudflare（第一次）

### 1. 建立 API Token（給命令列用）

Cloudflare 後台 → 右上頭像 → My Profile → API Tokens → **Create Token** → 選「Edit Cloudflare Workers」範本，
再加一列權限 **Account → D1 → Edit**，Account Resources 選這個網站的帳號。

### 2. 建立資料庫與密碼

```bash
export CLOUDFLARE_API_TOKEN=...            # 上一步的 Token
npx wrangler d1 create travel-site         # 把輸出的 database_id 填進 wrangler.jsonc
npm run db:migrate:remote                  # 建立 inquiries 資料表
npx wrangler secret put STAFF_PASSWORD     # 員工頁密碼（也可部署後在後台設定）
```

### 3. 第一次部署

```bash
NEXT_PUBLIC_SITE_URL=https://travel-site.<帳號子網域>.workers.dev npm run build
npx wrangler deploy
```

### 4. 設定自動部署（內容改了網站自動更新）

Cloudflare 後台 → Workers & Pages → quanhan → Settings → **Builds** → Connect 到 GitHub repo：

| 欄位 | 值 |
| --- | --- |
| Root directory | `travel-site`（repo 只放本網站時留空） |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Build variables | `NEXT_PUBLIC_SITE_URL` = 正式網址；有用 Turnstile 再加 `NEXT_PUBLIC_TURNSTILE_SITE_KEY` |

之後在 `/admin` 按儲存 → GitHub 出現 commit → Cloudflare 自動建置，約 1–3 分鐘後網站更新。

### 5. 內容後台登入

1. 修改 `public/admin/config.yml` 的 `repo`、`branch`（以及 `root_dir`）指向實際的 GitHub repo。
2. 編輯者需有該 repo 的寫入權限，到 GitHub → Settings → Developer settings → **Fine-grained personal access tokens**
   建立 Token：只選這個 repo，權限 **Contents: Read and write**。
3. 打開 `https://網址/admin/` →「使用存取權杖登入」→ 貼上 Token。Token 只存在該瀏覽器。

### 選用功能（都用 `wrangler secret put` 設定）

| 功能 | 設定 |
| --- | --- |
| Turnstile 防機器人 | 建置變數 `NEXT_PUBLIC_TURNSTILE_SITE_KEY`＋secret `TURNSTILE_SECRET_KEY` |
| Email 通知 | `RESEND_API_KEY`、`NOTIFY_FROM_EMAIL`（需驗證網域）；收件人在後台「網站設定 → 新詢問通知 Email」 |
| LINE 通知 | `LINE_CHANNEL_ACCESS_TOKEN`、`LINE_NOTIFY_TO`（使用者或群組 ID）。LINE Notify 已停止服務，改用 Messaging API |
| 自訂網域 | Workers → quanhan → Settings → Domains & Routes，並把 `.env.production` 的 `NEXT_PUBLIC_SITE_URL` 改成新網址 |

## 查看詢問單

`https://網址/staff/inquiries`，帳號任意、密碼為 `STAFF_PASSWORD`。顯示最新 1000 筆（台灣時間），
可下載 CSV 用 Excel 開啟。進階查詢可在 Cloudflare 後台 → D1 → travel-site → Console 執行 SQL。

## 上線前業主要提供或確認

- [ ] Logo（橫式、透明背景）、品牌主色、品牌故事與照片
- [ ] 公司全名、旅行業執照字號、品保會員編號、統一編號、代表人、聯絡人
- [ ] 履約保證保險與責任保險的投保金額與保險公司
- [ ] 電話、傳真、Email、地址、營業時間、LINE 官方帳號、Facebook／Instagram
- [ ] 關於我們、個資告知、定型化契約、取消退費規定的正式內容（目前為範例）
- [ ] 實際行程、出發日與價格、行程照片（請確認有使用權）
- [ ] 正式網域（選用）
