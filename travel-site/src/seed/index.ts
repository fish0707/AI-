/**
 * Loads sample content so the site can be previewed before the owner enters real data.
 * Run locally with:  npm run seed
 * Safe to re-run: existing sample documents (matched by slug) are replaced.
 *
 * The legal pages are drafts based on the Tourism Administration's standard contract
 * and the Personal Data Protection Act. The owner must review them before launch.
 */
import { randomBytes } from 'crypto'
import { getPayload } from 'payload'
import config from '../payload.config'
import { lexical } from './lexical'

const payload = await getPayload({ config })

const day = (offsetDays: number) => {
  const d = new Date()
  d.setUTCHours(4, 0, 0, 0) // noon in Taiwan
  d.setUTCDate(d.getUTCDate() + offsetDays)
  return d.toISOString()
}

async function upsert<T extends 'destinations' | 'tours' | 'pages' | 'articles'>(
  collection: T,
  slug: string,
  data: Record<string, unknown>,
) {
  const existing = await payload.find({ collection, where: { slug: { equals: slug } }, limit: 1, depth: 0 })
  if (existing.docs[0]) {
    return payload.update({ collection, id: existing.docs[0].id, data: data as never })
  }
  return payload.create({ collection, data: { ...data, slug } as never })
}

// ---------- Admin account (local preview only) ----------
const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@example.com'
const users = await payload.find({ collection: 'users', limit: 1 })
if (users.totalDocs === 0) {
  const password = process.env.SEED_ADMIN_PASSWORD ?? randomBytes(9).toString('base64url')
  await payload.create({ collection: 'users', data: { email: adminEmail, password, name: '系統管理員', role: 'admin' } })
  console.log(`Created admin ${adminEmail} with password: ${password}`)
}

// ---------- Site settings ----------
await payload.updateGlobal({
  slug: 'site-settings',
  data: {
    brandName: '晴旅旅行社',
    tagline: '帶你看見更遠的風景',
    primaryColor: '#0e5a6b',
    accentColor: '#e8711a',
    brandStory:
      '（範例文字）我們相信旅行不只是走過景點，而是與家人朋友一起留下的回憶。\n從行程設計、報名到出發前說明，同一位專員全程陪伴，讓每一位旅客都能安心出發。',
    defaultDescription: '團體旅遊、自由行、客製包團與企業旅遊，日本、韓國、東南亞、歐洲行程，專人一對一服務。',
    companyName: '晴旅旅行社股份有限公司（範例）',
    licenseNo: '交觀甲字第0000號（範例）',
    qualityAssuranceNo: '品保北0000號（範例）',
    taxId: '00000000',
    representative: '王大明',
    contactPerson: '陳小姐',
    insurance: '本公司已依法投保履約保證保險新台幣 6,000 萬元及旅行業責任保險（範例文字，請改為實際投保內容）。',
    phone: '02-2345-6789',
    fax: '02-2345-6788',
    email: 'service@example.com',
    address: '台北市中山區範例路 100 號 8 樓',
    businessHours: '週一至週五 09:00–18:00，週六 10:00–16:00',
    lineUrl: 'https://line.me/',
    facebookUrl: 'https://www.facebook.com/',
  },
})

await payload.updateGlobal({
  slug: 'homepage',
  data: {
    slides: [
      { title: '冬季北海道・雪祭與流冰', subtitle: '保證出團，領隊全程帶領', link: '/tours?destination=hokkaido' },
      { title: '2027 京阪神賞櫻', subtitle: '早鳥報名中', link: '/tours?destination=kansai' },
      { title: '員工旅遊・企業包團', subtitle: '依人數與預算免費規劃', link: '/custom' },
    ],
  },
})

// ---------- Destinations ----------
const destinationData = [
  { slug: 'hokkaido', name: '北海道', region: 'japan', order: 10, intro: '冬季雪祭、流冰、溫泉，夏季薰衣草花海。' },
  { slug: 'kansai', name: '京阪神', region: 'japan', order: 20, intro: '京都古寺、大阪美食、神戶夜景。' },
  { slug: 'okinawa', name: '沖繩', region: 'japan', order: 30, intro: '飛行時間短，海島度假與親子旅遊首選。' },
  { slug: 'seoul', name: '首爾', region: 'korea', order: 40, intro: '購物、美食、韓劇場景與冬季滑雪。' },
  { slug: 'bali', name: '峇里島', region: 'sea', order: 50, intro: '私人泳池別墅、梯田與海神廟夕陽。' },
  { slug: 'danang', name: '峴港', region: 'sea', order: 60, intro: '巴拿山、會安古鎮，高CP值海灘度假。' },
  { slug: 'switzerland', name: '瑞士', region: 'europe', order: 70, intro: '少女峰、冰河列車與湖光山色。' },
  { slug: 'hualien-taitung', name: '花蓮台東', region: 'taiwan', order: 80, intro: '太魯閣、花東縱谷、熱氣球。' },
]
const dest: Record<string, number> = {}
for (const d of destinationData) {
  const doc = await upsert('destinations', d.slug, d)
  dest[d.slug] = doc.id
}

// ---------- Tours ----------
const groupNotes = [
  '本行程報價以 2 人一室為準，單人報名須補單人房差。',
  '護照效期需在回程日後 6 個月以上。',
  '如遇天候、交通或不可抗力因素，行程順序可能調整，以當地安排為準。',
  '報名後請於 3 日內繳交訂金，餘款請於出發前 14 日付清。',
]

const tours = [
  {
    slug: 'hokkaido-winter-5d',
    title: '冬季北海道 5 日｜札幌雪祭・小樽運河・旭山動物園・溫泉三泊',
    productCode: 'JHK05A',
    tourType: 'group',
    featured: true,
    destinations: [dest.hokkaido],
    days: 5,
    nights: 4,
    departureCity: '桃園',
    airline: '中華航空',
    minGroupSize: 16,
    summary: '冬季限定札幌雪祭與小樽運河燈之路，入住三晚溫泉飯店，品嚐帝王蟹與成吉思汗烤肉。',
    highlights: [
      { text: '札幌雪祭期間出發，欣賞大型冰雕' },
      { text: '三晚溫泉飯店，享受露天風呂' },
      { text: '旭山動物園企鵝散步' },
      { text: '特別安排帝王蟹吃到飽' },
    ],
    itinerary: [
      { title: '桃園 → 新千歲機場 → 支笏湖冰濤祭 → 溫泉飯店', description: '搭乘豪華客機飛往北海道，抵達後前往支笏湖欣賞冰濤祭，夜宿溫泉飯店。', breakfast: '敬請自理', lunch: '機上套餐', dinner: '飯店自助餐', hotel: '定山溪鶴雅休閒溫泉 或同級' },
      { title: '小樽運河 → 北一硝子 → 音樂盒堂 → 札幌雪祭', description: '漫步小樽運河與堺町通，晚間前往大通公園欣賞雪祭冰雕。', breakfast: '飯店內', lunch: '小樽壽司', dinner: '成吉思汗烤肉', hotel: '札幌京王廣場飯店 或同級' },
      { title: '旭山動物園 → 層雲峽冰瀑祭', description: '觀賞企鵝散步，晚間前往層雲峽欣賞冰瀑祭燈光。', breakfast: '飯店內', lunch: '旭川拉麵', dinner: '飯店自助餐', hotel: '層雲峽朝陽亭 或同級' },
      { title: '美瑛青池 → 白鬚瀑布 → 富良野 → 札幌', description: '冬季點燈的青池與白鬚瀑布，下午返回札幌自由購物。', breakfast: '飯店內', lunch: '富良野起司料理', dinner: '帝王蟹吃到飽', hotel: '札幌京王廣場飯店 或同級' },
      { title: '札幌 → 新千歲機場 → 桃園', description: '前往機場搭機返回台灣，結束美好旅程。', breakfast: '飯店內', lunch: '機上套餐', dinner: '敬請自理' },
    ],
    departures: [
      { date: day(45), status: 'guaranteed', price: 45900, childPrice: 42900, singleSupplement: 9000, deposit: 10000, seats: 32, seatsLeft: 4 },
      { date: day(52), status: 'open', price: 46900, childPrice: 43900, singleSupplement: 9000, deposit: 10000, seats: 32, seatsLeft: 18 },
      { date: day(59), status: 'waitlist', price: 47900, childPrice: 44900, singleSupplement: 9000, deposit: 10000, seats: 32, seatsLeft: 0 },
      { date: day(66), status: 'full', price: 46900, seats: 32, seatsLeft: 0 },
    ],
    includes: '來回經濟艙機票及燃油附加費\n行程表所列住宿、餐食、門票及遊覽車\n機場稅、安檢費\n500 萬旅行業責任保險及 20 萬意外醫療險\n專業領隊全程服務',
    excludes: '個人護照費用\n領隊與司機小費每人每日新台幣 300 元\n個人消費與行李超重費\n單人房差',
    notes: groupNotes.join('\n'),
  },
  {
    slug: 'kansai-sakura-6d',
    title: '京阪神賞櫻 6 日｜嵐山・清水寺・奈良公園・大阪城夜櫻',
    productCode: 'JKS06S',
    tourType: 'group',
    featured: true,
    destinations: [dest.kansai],
    days: 6,
    nights: 5,
    departureCity: '桃園',
    airline: '長榮航空',
    minGroupSize: 16,
    summary: '櫻花季出發，京都嵐山、清水寺、哲學之道、大阪城夜櫻一次走遍，含一晚溫泉會席料理。',
    highlights: [{ text: '大阪城西之丸庭園夜櫻' }, { text: '嵐山小火車' }, { text: '一晚有馬溫泉會席料理' }],
    itinerary: [
      { title: '桃園 → 關西機場 → 臨空城 Outlet', breakfast: '敬請自理', lunch: '機上套餐', dinner: '日式燒肉', hotel: '關西機場日航 或同級' },
      { title: '奈良公園 → 東大寺 → 宇治平等院', breakfast: '飯店內', lunch: '奈良鄉土料理', dinner: '飯店自助餐', hotel: '京都翠嵐 或同級' },
      { title: '嵐山小火車 → 渡月橋 → 竹林小徑 → 金閣寺', breakfast: '飯店內', lunch: '湯豆腐料理', dinner: '京風會席', hotel: '京都翠嵐 或同級' },
      { title: '清水寺 → 二三年坂 → 哲學之道 → 有馬溫泉', breakfast: '飯店內', lunch: '京都拉麵', dinner: '溫泉會席料理', hotel: '有馬溫泉兵衛向陽閣 或同級' },
      { title: '神戶北野異人館 → 大阪城夜櫻 → 心齋橋', breakfast: '飯店內', lunch: '神戶牛排', dinner: '敬請自理', hotel: '大阪希爾頓 或同級' },
      { title: '大阪 → 關西機場 → 桃園', breakfast: '飯店內', lunch: '敬請自理', dinner: '機上套餐' },
    ],
    departures: [
      { date: day(95), status: 'open', price: 52900, childPrice: 49900, singleSupplement: 12000, deposit: 10000, seats: 30, seatsLeft: 22 },
      { date: day(99), status: 'open', price: 54900, childPrice: 51900, singleSupplement: 12000, deposit: 10000, seats: 30, seatsLeft: 26 },
      { date: day(103), status: 'open', price: 53900, childPrice: 50900, singleSupplement: 12000, deposit: 10000, seats: 30, seatsLeft: 30 },
    ],
    includes: '來回經濟艙機票及燃油附加費\n行程表所列住宿、餐食、門票及遊覽車\n500 萬旅行業責任保險及 20 萬意外醫療險',
    excludes: '個人護照費用\n領隊與司機小費每人每日新台幣 300 元\n個人消費',
    notes: groupNotes.join('\n'),
  },
  {
    slug: 'seoul-ski-5d',
    title: '首爾滑雪 5 日｜雪場教學・韓服體驗・明洞購物',
    productCode: 'KSL05W',
    tourType: 'group',
    featured: true,
    destinations: [dest.seoul],
    days: 5,
    nights: 4,
    departureCity: '桃園',
    airline: '大韓航空',
    minGroupSize: 16,
    summary: '專業教練中文滑雪教學，含雪具雪衣租借，再加上景福宮韓服體驗與明洞、弘大自由購物。',
    highlights: [{ text: '中文滑雪教練 2 小時教學' }, { text: '景福宮韓服體驗' }, { text: '人參雞湯與韓式烤肉' }],
    itinerary: [
      { title: '桃園 → 仁川機場 → 首爾塔', breakfast: '敬請自理', lunch: '機上套餐', dinner: '韓式烤肉', hotel: '首爾樂天城市 或同級' },
      { title: '滑雪場一日（含教學與雪具）', breakfast: '飯店內', lunch: '雪場餐券', dinner: '部隊鍋', hotel: '雪場度假村 或同級' },
      { title: '南怡島 → 小法國村', breakfast: '飯店內', lunch: '春川辣炒雞', dinner: '人參雞湯', hotel: '首爾樂天城市 或同級' },
      { title: '景福宮韓服體驗 → 北村韓屋村 → 明洞', breakfast: '飯店內', lunch: '韓定食', dinner: '敬請自理', hotel: '首爾樂天城市 或同級' },
      { title: '弘大 → 仁川機場 → 桃園', breakfast: '飯店內', lunch: '敬請自理', dinner: '機上套餐' },
    ],
    departures: [
      { date: day(20), status: 'guaranteed', price: 29900, childPrice: 27900, singleSupplement: 6000, deposit: 8000, seats: 30, seatsLeft: 3 },
      { date: day(34), status: 'open', price: 28900, childPrice: 26900, singleSupplement: 6000, deposit: 8000, seats: 30, seatsLeft: 12 },
      { date: day(48), status: 'open', price: 27900, childPrice: 25900, singleSupplement: 6000, deposit: 8000, seats: 30, seatsLeft: 25 },
    ],
    includes: '來回機票\n住宿、餐食、門票\n滑雪教學、雪具雪衣租借\n旅行業責任保險',
    excludes: '個人護照費用\n小費每人每日新台幣 300 元',
    notes: groupNotes.join('\n'),
  },
  {
    slug: 'switzerland-jungfrau-10d',
    title: '瑞士少女峰 10 日｜冰河列車・馬特洪峰・琉森湖遊船',
    productCode: 'ECH10P',
    tourType: 'partner',
    partnerName: '（範例）合作旅行社',
    featured: true,
    destinations: [dest.switzerland],
    days: 10,
    nights: 8,
    departureCity: '桃園',
    airline: '阿聯酋航空',
    minGroupSize: 16,
    summary: '搭乘冰河列車橫越阿爾卑斯山，登上少女峰與葛內拱特觀景台，眺望馬特洪峰。',
    highlights: [{ text: '冰河列車全景車廂' }, { text: '少女峰、葛內拱特雙登山' }, { text: '琉森湖遊船' }],
    itinerary: [
      { title: '桃園 → 杜拜 → 蘇黎世', dinner: '機上套餐' },
      { title: '蘇黎世 → 萊茵瀑布 → 琉森', breakfast: '機上', lunch: '瑞士料理', dinner: '飯店內', hotel: '琉森 4 星 或同級' },
      { title: '琉森湖遊船 → 鐵力士山', breakfast: '飯店內', lunch: '山頂餐廳', dinner: '起司火鍋', hotel: '琉森 4 星 或同級' },
      { title: '茵特拉肯 → 少女峰', breakfast: '飯店內', lunch: '山頂餐廳', dinner: '飯店內', hotel: '茵特拉肯 4 星 或同級' },
      { title: '策馬特 → 葛內拱特觀景台', breakfast: '飯店內', lunch: '山上餐廳', dinner: '飯店內', hotel: '策馬特 4 星 或同級' },
      { title: '冰河列車 → 聖摩里茲', breakfast: '飯店內', lunch: '列車上', dinner: '飯店內', hotel: '聖摩里茲 4 星 或同級' },
      { title: '伯連納快車 → 盧加諾', breakfast: '飯店內', lunch: '義式料理', dinner: '飯店內', hotel: '盧加諾 4 星 或同級' },
      { title: '盧加諾 → 伯恩舊城', breakfast: '飯店內', lunch: '瑞士料理', dinner: '飯店內', hotel: '伯恩 4 星 或同級' },
      { title: '蘇黎世 → 杜拜', breakfast: '飯店內', lunch: '敬請自理', dinner: '機上套餐' },
      { title: '杜拜 → 桃園', breakfast: '機上' },
    ],
    departures: [
      { date: day(120), status: 'open', price: 168000, childPrice: 158000, singleSupplement: 32000, deposit: 30000, seats: 26, seatsLeft: 20 },
      { date: day(155), status: 'open', price: 172000, childPrice: 162000, singleSupplement: 32000, deposit: 30000, seats: 26, seatsLeft: 26 },
    ],
    includes: '來回經濟艙機票\n行程表所列住宿、餐食、門票、火車票\n歐洲申根旅遊保險',
    excludes: '個人護照費用\n小費每人每日歐元 12 元',
    notes: groupNotes.join('\n'),
  },
  {
    slug: 'bali-villa-fit-5d',
    title: '峇里島私人泳池別墅自由行 5 日｜機票＋三晚別墅＋一晚海景飯店',
    productCode: 'SBA05F',
    tourType: 'fit',
    featured: true,
    destinations: [dest.bali],
    days: 5,
    nights: 4,
    departureCity: '桃園',
    airline: '長榮航空',
    priceFrom: 32900,
    summary: '機票加住宿彈性組合，三晚烏布私人泳池別墅、一晚金巴蘭海景飯店，含機場接送。',
    highlights: [{ text: '三晚私人泳池別墅' }, { text: '含機場來回接送' }, { text: '可加購包車與 SPA' }],
    includes: '來回經濟艙機票\n四晚住宿含早餐\n機場來回接送',
    excludes: '簽證費用\n當地行程與餐食\n個人消費',
    notes: '出發日期可自選，價格依日期與房況浮動，請洽專人報價。\n護照效期需在回程日後 6 個月以上。',
  },
  {
    slug: 'okinawa-company-trip-4d',
    title: '企業員工旅遊｜沖繩 4 日 包團範例行程',
    productCode: 'COK04C',
    tourType: 'custom',
    featured: false,
    destinations: [dest.okinawa],
    days: 4,
    nights: 3,
    departureCity: '桃園',
    priceFrom: 21900,
    minGroupSize: 20,
    summary: '20 人以上即可包團，可安排尾牙晚宴、團隊活動與獎勵旅遊，行程、飯店與餐食皆可依預算調整。',
    highlights: [{ text: '可安排包場晚宴與抽獎活動' }, { text: '美麗海水族館' }, { text: '可開立公司發票' }],
    itinerary: [
      { title: '桃園 → 那霸 → 國際通', description: '抵達後前往國際通，晚間安排迎賓晚宴。' },
      { title: '美麗海水族館 → 古宇利島', description: '可加購團隊體驗活動。' },
      { title: '萬座毛 → 美國村 → 公司晚宴', description: '晚間可安排包場晚宴與表演。' },
      { title: '首里城 → 那霸 → 桃園' },
    ],
    notes: '本行程為範例，實際行程、價格依人數、日期與需求報價。',
  },
  {
    slug: 'hualien-taitung-3d',
    title: '花東縱谷 3 日｜太魯閣・鹿野高台熱氣球・池上伯朗大道',
    productCode: 'THT03A',
    tourType: 'group',
    featured: false,
    destinations: [dest['hualien-taitung']],
    days: 3,
    nights: 2,
    departureCity: '台北車站',
    minGroupSize: 16,
    summary: '搭乘火車輕鬆往返，走訪太魯閣、池上伯朗大道，夏季加碼鹿野高台熱氣球。',
    highlights: [{ text: '火車往返免開車' }, { text: '池上便當與米鄉' }],
    itinerary: [
      { title: '台北 → 花蓮 → 太魯閣國家公園', breakfast: '敬請自理', lunch: '原住民風味餐', dinner: '飯店自助餐', hotel: '花蓮翰品酒店 或同級' },
      { title: '花東縱谷 → 池上伯朗大道 → 知本溫泉', breakfast: '飯店內', lunch: '池上便當', dinner: '溫泉飯店', hotel: '知本老爺酒店 或同級' },
      { title: '鹿野高台 → 台東 → 台北', breakfast: '飯店內', lunch: '台東風味餐', dinner: '敬請自理' },
    ],
    departures: [
      { date: day(12), status: 'guaranteed', price: 12800, childPrice: 11800, singleSupplement: 3000, deposit: 3000, seats: 40, seatsLeft: 8 },
      { date: day(26), status: 'open', price: 12800, childPrice: 11800, singleSupplement: 3000, deposit: 3000, seats: 40, seatsLeft: 30 },
    ],
    includes: '來回火車票\n住宿、餐食、門票、遊覽車\n旅行業責任保險',
    excludes: '個人消費\n小費',
    notes: '國內旅遊適用國內旅遊定型化契約。',
  },
]
for (const t of tours) {
  const { slug, ...data } = t
  await upsert('tours', slug, { ...data, published: true })
}

// ---------- Static pages (drafts for the owner to review) ----------
const pages = [
  {
    slug: 'about',
    title: '關於我們',
    content: lexical([
      ['p', '晴旅旅行社（範例）成立於 2010 年，為交通部觀光署核准之綜合／甲種旅行社，並為中華民國旅行業品質保障協會會員。'],
      ['p', '我們提供日本、韓國、東南亞、歐洲等團體旅遊，以及自由行、客製包團與企業獎勵旅遊服務。'],
      ['p', '（請業主改寫為公司實際介紹。）'],
    ]),
  },
  {
    slug: 'privacy',
    title: '個人資料蒐集告知事項與隱私權政策',
    content: lexical([
      ['p', '依《個人資料保護法》第 8 條規定，本公司向您告知下列事項：'],
      ['h2', '一、蒐集目的'],
      ['p', '旅行業務、旅遊諮詢與報價、訂位與開票、保險、客戶服務、行銷（經您同意者）。'],
      ['h2', '二、個人資料類別'],
      ['p', '姓名、電話、電子郵件、LINE ID、出生年月日、護照資料（報名時）、其他您於表單中提供之資料。'],
      ['h2', '三、利用期間、地區、對象及方式'],
      ['p', '於蒐集目的存續期間內，在台灣及旅遊目的地國家，提供予本公司、航空公司、住宿業者、當地接待業者、保險公司及相關主管機關，以電子或書面方式利用。'],
      ['h2', '四、您的權利'],
      ['p', '您可向本公司請求查詢、閱覽、製給複本、補充或更正、停止蒐集處理利用或刪除您的個人資料。'],
      ['h2', '五、不提供之影響'],
      ['p', '若您不提供必要之個人資料，本公司可能無法為您提供報價或辦理旅遊手續。'],
      ['p', '（範例內容，上線前請由業主或法律顧問確認。）'],
    ]),
  },
  {
    slug: 'contract',
    title: '旅遊定型化契約',
    content: lexical([
      ['p', '本公司與旅客簽訂之旅遊契約，均依交通部觀光署公告之「國外旅遊定型化契約書範本」及「國內旅遊定型化契約書範本」辦理。'],
      ['p', '報名時專人將提供契約書供您審閱，您享有至少一日之契約審閱期間。'],
      ['p', '契約範本全文可於交通部觀光署行政資訊網「旅行業」相關規定下載。'],
      ['p', '（請業主確認並附上公司實際使用之契約檔案。）'],
    ]),
  },
  {
    slug: 'cancellation',
    title: '取消與退費規定',
    content: lexical([
      ['p', '旅客於旅遊活動開始前解除契約者，依國外旅遊定型化契約書範本規定，應賠償旅行業者下列費用：'],
      ['ul', [
        '通知於旅遊開始前第 41 日以前到達者：旅遊費用 5%',
        '通知於旅遊開始前第 31 日至第 40 日以前到達者：旅遊費用 10%',
        '通知於旅遊開始前第 21 日至第 30 日以前到達者：旅遊費用 20%',
        '通知於旅遊開始前第 2 日至第 20 日以前到達者：旅遊費用 30%',
        '通知於旅遊開始前 1 日到達者：旅遊費用 50%',
        '通知於旅遊開始日或開始後到達或未通知不參加者：旅遊費用 100%',
      ]],
      ['p', '旅行業者如能證明其所受損害超過上列標準者，得就其實際損害請求賠償。已代繳之簽證或其他規費得予扣除。'],
      ['p', '（範例內容，請以觀光署最新公告之契約範本為準，並由業主確認。）'],
    ]),
  },
]
for (const p of pages) {
  const { slug, ...data } = p
  await upsert('pages', slug, { ...data, published: true, showInFooter: true })
}

// ---------- Articles ----------
const articles = [
  {
    slug: 'hokkaido-winter-packing',
    title: '冬天去北海道要穿什麼？雪地穿搭與行李清單',
    excerpt: '零下 10 度的札幌要怎麼穿？洋蔥式穿法、雪靴選擇與必帶小物一次整理。',
    destinations: [dest.hokkaido],
    publishedAt: day(-3),
    content: lexical([
      ['p', '北海道冬季白天氣溫約零下 5 度，夜間可能低於零下 10 度，室內則有暖氣，建議採用洋蔥式穿法。'],
      ['h2', '穿搭重點'],
      ['ul', ['發熱衣＋刷毛中層＋防風防水外套', '防滑雪靴或加裝冰爪', '毛帽、手套、圍巾']],
      ['h2', '必帶小物'],
      ['ul', ['暖暖包', '護唇膏與乳液', '行動電源（低溫耗電快）']],
    ]),
  },
  {
    slug: 'kyoto-sakura-guide',
    title: '2027 京都賞櫻時間與私房景點',
    excerpt: '京都櫻花通常在 3 月底至 4 月上旬滿開，整理哲學之道、嵐山、醍醐寺等熱門與私房景點。',
    destinations: [dest.kansai],
    publishedAt: day(-10),
    content: lexical([
      ['p', '京都櫻花一般於 3 月下旬開花，4 月上旬滿開，實際時間每年依氣溫略有不同。'],
      ['h2', '熱門賞櫻景點'],
      ['ul', ['哲學之道', '嵐山渡月橋', '醍醐寺', '平安神宮']],
    ]),
  },
]
for (const a of articles) {
  const { slug, ...data } = a
  await upsert('articles', slug, { ...data, published: true })
}

console.log('Seed complete.')
process.exit(0)
