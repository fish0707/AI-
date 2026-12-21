# 旅行社網站：範本逆向分析與建置架構建議

> 分析日期：2026-12-21
> 方法：直接下載兩站的 HTML、JS、CSS 與 HTTP header，比對網域、檔案路徑、API 呼叫與參數。
> 標「推論」的項目是從線索推得，沒有直接證據。

---

## 1. 範本一：fifitour.com.tw（大聲旅行社／喜多方旅遊網）

### 1.1 證據

| 觀察項目 | 實際內容 |
|---|---|
| HTTP header | `Server: Apache/2.4.58 (Ubuntu)`、`Set-Cookie: PHPSESSID=…` |
| 頁面 | 靜態 `.html`：`index.html`、`travel_list.html`、`travel_list_tour.html`、`travel_detail.html`、`order.html`、`login.html`、`member_edit.html`、`member_order_list.html` |
| 前端函式庫 | jQuery 1.12.4、jQuery UI 1.13、Bootstrap 3、slick 輪播、moment + daterangepicker、summernote 編輯器、lozad 延遲載入、html5shiv／respond（IE8 相容） |
| API 位置（`js/init.js`） | `Api_URL = "https://paas-api.ittms.com.tw/ittms/"`、`Member_URL = "https://paas-api.ittms.com.tw/member/"` |
| 租戶代碼 | `ittms_code = "C000605"`，每支 API 都帶這個值和 `BranchID` |
| API 驗證 | 每次請求都帶 `date` 和 `checksum`（MD5），值放在頁面的 hidden input；會員請求另帶 `AccessToken`（存在 localStorage） |
| 圖片 | `ittms-img.ittms.com.tw/Images/C000605/...` |
| 主要 API | `get_top_menu_new.php`、`get_travel_group_new.php`、`get_travel_list_new.php`、`get_continent.php`、`get_from_city.php`、`get_advertise_banner_classify_new.php`、`get_other_link_new.php` |
| 會員／訂單 API | `login.php`、`login_social.php`、`add_member.php`、`order_list.php`、`order_new.php`、`get_sales_new.php`、`user_information_new.php` |
| 社群登入 | Google（`gapi.auth2`）、LINE Login、Facebook SDK |
| 訂購 | `order.html` 顯示「每人訂金」，送出到 `order_new.php`；頁面上沒有看到任何金流（綠界、藍新、TapPay 等） |

### 1.2 架構推導

```
瀏覽器 ──(靜態 HTML/JS)──> www.fifitour.com.tw  (Apache + PHP，只放樣板)
   │
   └──(jQuery AJAX，帶 ittms_code + MD5 checksum)──> paas-api.ittms.com.tw
                                                    ├─ /ittms/*.php   行程、團期、選單、Banner
                                                    ├─ /member/*.php  會員、登入、訂單
                                                    └─ ittms-img      圖片
                                                         │
                                                    ITTMS 旅行社後台（多租戶 SaaS）
                                                    團控、報名、會員、業務分派
```

- 這是**旅行社 ERP 附送的多租戶前台樣板**。旅行社在 ITTMS 後台上架行程，前台只是一套共用模板，用 `ittms_code` 區分是哪一家。
- 頁面幾乎沒有伺服器端內容，所有資料都在瀏覽器載入後用 AJAX 取得（client-side rendering）。
- 訂購是「送出報名單 → 分派業務 → 線下收款」，不是線上交易。

### 1.3 發現的問題

1. **安全性**：`login.html` 從 API 取回 LINE Login 的 `SECRET` 存到前端變數 `LineSecret`。Channel Secret 應只存在伺服器端，外洩後他人可以偽造登入流程。
2. **Google 登入大概已失效**：`gapi.auth2`（Google Sign-In JavaScript Platform Library）已在 2023 年停用，必須改用 Google Identity Services。
3. **隱私**：用 `pv.sohu.com/cityjson` 取得使用者 IP，等於把每位訪客的 IP 送給中國的第三方服務。
4. **過時元件**：jQuery 1.12.4 有已知的 XSS 漏洞（CVE-2015-9251、CVE-2019-11358、CVE-2020-11022/11023）；還載入 IE8 相容檔；版權年份停在 2021。
5. **SEO 很弱**：行程內容不在 HTML 裡，`<title>` 只有公司名稱，搜尋引擎幾乎抓不到行程。
6. **API 驗證薄弱**：checksum 直接印在頁面上，任何人都能拿來呼叫 API。

---

## 2. 範本二：tctour.tourcenter.com.tw（雄獅 B2B2C 白牌站）

### 2.1 證據

| 觀察項目 | 實際內容 |
|---|---|
| 品牌痕跡 | favicon 來自 `static.liontech.com.tw/ConsoleAPData/PublicationStatic/lion_tw_bbc/`；header、footer 模組叫 `header_bbc_lion`、`footer_bbc_lion`；麵包屑第一層連到 `https://travel.liontravel.com`；舊版 IE 會被導到 `travel.liontravel.com` |
| 後端框架 | ASP.NET MVC：`/travel/routejs.axd/.../router.js`（RouteJs 2.2.0），路由為 `Search/ReactProductSearch`、`Detail/ReactProductDetail`、`TourDetail` |
| 前端 | React 18（`react18.production.min.js`），搜尋頁是一包約 860 KB 的 bundle：`/_webassets/lightspeed/subsitebundles/Travel-React/search/js/index.js`，用 axios 和 fetch 打 API |
| 平台代號 | 路徑裡的 `lightspeed`、`consoleap`、`subsitebundles` → 雄獅內部的子站平台 |
| 搜尋參數 | `ArriveID`、`DepartureID`、`GoDateStart`、`GoDateEnd`、`Keywords`、`PriceRange`、`AirlineList`、`SortersList`；搜尋條件設定檔 `/_webassets/customsearchpaneldata/trs1newlightspeed.js` |
| 其他功能 | 行程比較：`/common/insertcompare`、`/common/deletecompare`、`/common/getcomparebytype` |
| 追蹤 | GTM（`GTM-WCH6SN9`）＋ `/travel/scripts/shared/ga4.manager.js` |
| 結構化資料 | JSON-LD `BreadcrumbList`、Open Graph（`og:type=product`、`fb:app_id`） |
| HTTP header | `Strict-Transport-Security: max-age=15724800; includeSubDomains`。這個數值剛好是 Kubernetes ingress-nginx 的預設值（推論：跑在 K8s 上） |

### 2.2 架構推導

```
瀏覽器 ──> tctour.tourcenter.com.tw （雄獅給分銷商的子站）
              │  ASP.NET MVC 輸出外殼頁 + React 18 掛載 #root
              │  共用 header/footer 模組（雄獅 BBC 模板）
              └─ API：搜尋、比較、詳情 ──> 雄獅商品庫、團控、訂單、金流
```

- **BBC = Business-to-Business-to-Consumer**。雄獅把自家的商品庫、搜尋、詳情和訂購系統包成白牌子站，讓同業（tourcenter／tctour）用自己的網域和招牌賣雄獅的團。
- 分銷商自己幾乎不必維護系統，但商品、價格、版型和資料都由平台掌控。
- 和範本一相比，前端比較新（React 18、GA4），搜尋功能也比較完整。

### 2.3 限制

- 商品和雄獅官網相同，沒有差異化，SEO 上還有重複內容的問題。
- 客戶和訂單資料留在平台上，旅行社能拿到多少要看合約。
- 版型只能在平台允許的範圍內調整。

---

## 3. 兩個範本對照

| 項目 | fifitour（ITTMS） | tctour（雄獅 BBC） |
|---|---|---|
| 類型 | 旅行社 ERP 附送的前台 | 大型旅行社的同業白牌子站 |
| 商品來源 | 自己上架 | 主要賣雄獅的商品 |
| 前端 | jQuery + Bootstrap 3，靜態 HTML | React 18 SPA |
| 後端 | PHP API（paas-api.ittms.com.tw） | ASP.NET MVC，推論為 K8s |
| SEO | 差（內容靠 AJAX 載入） | 中（有 JSON-LD、OG，但內容主要靠 CSR） |
| 線上付款 | 沒看到，只收報名單 | 由平台處理 |
| 自主性 | 中 | 低 |
| 成本與速度 | 低、快 | 低、快 |

**結論**：兩個範本都是「租用平台」模式，不是自建系統。要做有自己品牌和商品、能直接面對消費者的旅行社網站，可以參考它們的頁面結構（列表 → 詳情 → 報名 → 會員訂單），但技術上建議另外規劃（見第 5 節）。

---

## 4. 直客旅行社網站還缺什麼

### 4.1 法規與信任（台灣旅行業一定要有）
- 頁尾放：公司全名、**交觀甲／乙字號**、**品保協會會員編號**、統一編號、代表人、地址電話。
- **履約保證保險**與**旅行業責任保險**的保額與保險公司。
- **國內外旅遊定型化契約**：報名時線上閱讀並勾選同意，保留同意紀錄（時間、IP、契約版本）。
- **個資法告知事項**、隱私權政策、Cookie 同意。
- 取消與退費規定（依定型化契約的解約賠償標準）、代收轉付收據或電子發票說明。

### 4.2 行程資訊
- 每日行程、餐食、住宿（飯店名稱或同級）、航班時刻。
- 費用**包含／不含**、單人房差、兒童或不佔床價、小費、自費項目、簽證與入境規定。
- **團期月曆**：每個團期的價格、可售位數、狀態（報名中／保證出團／候補／額滿）。
- 成團人數、行程 PDF 下載、行前說明會資訊。

### 4.3 交易
- **線上付訂金與尾款**：信用卡（含分期）、ATM 虛擬帳號、超商代碼、LINE Pay、Apple Pay。
- 報名時**暫時保留機位**（例如 20 分鐘），逾時自動釋放。
- 會員中心看得到訂單狀態、付款紀錄、旅客名單、行前通知、電子收據。

### 4.4 內容、SEO 與行銷
- 伺服器端渲染（SSR/ISR），讓搜尋引擎直接看到行程內容；JSON-LD 用 `Product`、`Offer`、`TouristTrip`；sitemap.xml、每頁不同的 title／description。
- 目的地指南、旅遊文章、FAQ、**旅客評價與照片**。
- GA4 電子商務事件（view_item、begin_checkout、purchase）、Meta Pixel + Conversions API、LINE Tag。
- 電子報、優惠券、早鳥價、推薦碼、會員等級。

### 4.5 客服
- LINE 官方帳號、線上客服、**客製旅遊詢價表**、出發前自動提醒（集合時間地點）、緊急聯絡電話。

### 4.6 品質
- 行動版優先、無障礙設計（WCAG 2.1 AA）、Core Web Vitals、WAF 和機器人防護、錯誤監控。

---

## 5. 建議系統架構

### 5.1 三種做法

| 做法 | 說明 | 適合 |
|---|---|---|
| A. 租用 SaaS 或白牌（就是兩個範本的做法） | 月租，幾週就能上線 | 預算少、商品主要向同業批 |
| **B. 自建 Headless 架構（建議）** | 自己的前台、後台和資料庫，串接金流和通知 | 要自有品牌、要經營會員、要做 SEO |
| C. 混合 | 團控繼續用現有 ERP，前台自建，透過 API 同步 | 已經有 ERP 而且離不開 |

### 5.2 做法 B 的技術選型

```
                 ┌──────────── Cloudflare（DNS、CDN、WAF、Turnstile 防機器人）────────────┐
                 │                                                                       │
消費者 ──> 前台：Next.js（App Router，SSR/ISR）            後台：Payload CMS 管理介面
           行程列表、詳情、報名、會員中心、文章              行程、團期、位控、訂單、內容、報表
                 │                                                │
                 └──────────────> API 層（Next.js Route Handlers / Payload）<──────┘
                                         │
       ┌──────────────┬──────────────┬───┴──────────┬──────────────┬───────────────┐
   PostgreSQL       Redis          物件儲存        金流            通知             搜尋
   主資料庫        保留機位 TTL    R2 / S3         綠界 ECPay       Email（Resend/SES） Meilisearch
                   快取、限流      行程圖、PDF      或藍新、TapPay   LINE Messaging API  或 Algolia
                                  護照影本(私有)   電子發票         簡訊（三竹）
```

| 層 | 建議 | 理由 |
|---|---|---|
| 前台 | Next.js + TypeScript + Tailwind | SSR/ISR 解決 SEO，生態系最大 |
| 後台／CMS | Payload CMS 3 | 可以直接嵌在 Next.js 裡，自動產生管理介面、權限和 API，行程、團期、訂單都能建成 collection |
| 資料庫 | PostgreSQL（Neon、Supabase 或 RDS） | 訂單和庫存需要交易一致性 |
| 快取與鎖 | Redis（Upstash） | 機位暫時保留、防止超賣、API 限流 |
| 金流 | 綠界 ECPay（信用卡、ATM、超商、電子發票一次處理）；需要更好的刷卡體驗可加 TapPay | 台灣旅行社最常見 |
| 會員登入 | Auth.js：Email、Google（Identity Services）、LINE Login | 密鑰只放在伺服器端 |
| 通知 | Resend 或 SES 寄信、LINE Messaging API、三竹簡訊 | 訂單確認、付款提醒、行前通知 |
| 部署 | Vercel 或 Cloudflare 放前台；資料庫用託管服務 | 免維運 |
| 監控 | Sentry、GA4、Uptime 監測 | 出錯即時知道 |

### 5.3 核心資料模型

```
Destination(目的地) ─┐
                     ├─< Product(行程)：名稱、天數、每日行程、包含/不含、圖片、PDF、SEO 欄位
                     │      └─< Departure(團期)：出發日、價格(大人/小孩/不佔床/單人房差)、
                     │                           總位數、已售、保留中、狀態、成團人數、訂金金額
                     │             └─< Booking(訂單)：訂單編號、會員、狀態、總額、已付、契約版本、同意紀錄
                     │                    ├─< Traveler(旅客)：中英文姓名、生日、護照號碼(加密)、護照效期、房型
                     │                    ├─< Payment(付款)：類型(訂金/尾款/退款)、金流交易編號、狀態
                     │                    └─  Invoice(發票／代收轉付收據)
Member(會員) ── Inquiry(客製詢價) ── Coupon(優惠券) ── Review(評價)
Article(文章)、Banner、Page(靜態頁)、Staff(員工) + Role(角色)、AuditLog(稽核紀錄)
```

### 5.4 訂單狀態流程

```
選團期與人數 → [保留機位 20 分鐘] → 待付訂金 ──付款成功──> 已付訂金 → 待付尾款 → 已付清 → 已出團 → 結團
                      │                │
                      └─逾時─> 釋放機位  └─逾期未付─> 自動取消
額滿 → 候補登記 →（有人取消）→ 通知候補者
任何階段 → 申請取消 → 依定型化契約計算賠償 → 退款
```

防超賣的做法：扣位用資料庫交易加上 `UPDATE ... WHERE sold + held + :n <= capacity`，保留中的位子用 Redis TTL 管理。

### 5.5 前台頁面
1. 首頁：搜尋框（目的地、出發月份、天數、預算）、主打行程、Banner、主題旅遊
2. 行程列表：篩選、排序、分頁（篩選條件放在 URL query，讓結果頁可以被搜尋引擎收錄）
3. 行程詳情：照片、亮點、每日行程、團期月曆、費用說明、注意事項、評價、立即報名
4. 報名流程（多步驟）：選團期與房型 → 填旅客資料 → 閱讀契約並同意 → 付款 → 完成
5. 會員中心：訂單、付款、旅客常用名單、收藏、優惠券
6. 內容頁：目的地指南、文章、FAQ、關於我們、法規資訊
7. 客製旅遊詢價、聯絡我們、說明會報名

### 5.6 表單
| 表單 | 重點 |
|---|---|
| 報名表 | 多步驟；React Hook Form + Zod，前後端共用同一份驗證規則；護照英文姓名格式與效期（出發日後 6 個月）檢查 |
| 客製詢價 | 目的地、日期、人數、預算、需求；送出後寫入 Inquiry 並推播給業務（LINE 或 Email） |
| 會員註冊與登入 | Email 驗證、社群登入、忘記密碼 |
| 候補、說明會、電子報 | 輕量表單，雙重確認（double opt-in） |
| 共通 | Cloudflare Turnstile 防機器人、伺服器端限流、個資欄位加密、上傳檔案放私有 bucket 並用有時效的簽章網址讀取、完整稽核紀錄 |

### 5.7 後台功能與角色
| 角色 | 功能 |
|---|---|
| 管理員 | 帳號與權限、系統設定、稽核紀錄 |
| 業務／OP（團控） | 行程與團期上架、位控、訂單處理、旅客名單匯出（給航空公司、保險公司、領隊）、詢價追蹤 |
| 財務 | 收款對帳（金流回傳）、退款、發票、營收報表 |
| 內容編輯 | 文章、Banner、目的地頁、SEO 設定 |

### 5.8 分階段上線
| 階段 | 內容 | 時間（參考） |
|---|---|---|
| 1. MVP | 行程展示、團期月曆、報名表（線下付款）、詢價表、LINE、法規頁、SEO 基礎 | 6–8 週 |
| 2. 線上交易 | 綠界金流、機位保留、會員中心、電子發票、自動通知信 | +4–6 週 |
| 3. 成長 | 評價、優惠券、電子報、GA4 電商事件與廣告轉換追蹤、內容行銷 | +4 週 |
| 4. 進階 | ERP 或供應商 API 串接、多語系、App | 視需要 |
