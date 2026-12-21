import type { CollectionBeforeChangeHook, CollectionConfig, FieldAccess } from 'payload'
import { canEditContent, publishedOrLoggedIn } from '../access'
import { publishedField, seoFields, slugField } from '../lib/fields'
import { departureStatuses, tourTypes } from '../lib/options'

const staffOnly: FieldAccess = ({ req }) => Boolean(req.user)

type DepartureRow = { date?: string | null; price?: number | null; status?: string | null }

/**
 * Keeps two summary fields in sync with the departures table so the list page can
 * sort and filter without reading every departure: the lowest bookable price and the
 * next upcoming departure date.
 */
const syncDepartureSummary: CollectionBeforeChangeHook = ({ data }) => {
  const today = new Date().toISOString().slice(0, 10)
  const upcoming = ((data.departures ?? []) as DepartureRow[])
    .filter((d) => d.date && d.date.slice(0, 10) >= today && d.status !== 'cancelled')
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))

  data.nextDeparture = upcoming[0]?.date ?? null
  // Tours without a date (custom, FIT) sort after dated tours instead of before them.
  data.departureSortKey = upcoming[0]?.date?.slice(0, 10) ?? '9999-12-31'

  const prices = upcoming
    .filter((d) => d.status !== 'full' && typeof d.price === 'number')
    .map((d) => d.price as number)
  if (prices.length > 0) data.priceFrom = Math.min(...prices)

  return data
}

export const Tours: CollectionConfig = {
  slug: 'tours',
  labels: { singular: '行程', plural: '行程' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'tourType', 'days', 'priceFrom', 'nextDeparture', 'published'],
    listSearchableFields: ['title', 'productCode'],
    group: '行程',
  },
  access: {
    read: publishedOrLoggedIn,
    create: canEditContent,
    update: canEditContent,
    delete: canEditContent,
  },
  hooks: { beforeChange: [syncDepartureSummary] },
  fields: [
    { name: 'title', label: '行程名稱', type: 'text', required: true },
    slugField('title'),
    publishedField,
    {
      name: 'featured',
      label: '首頁精選',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
    },
    {
      name: 'productCode',
      label: '產品編號',
      type: 'text',
      admin: { position: 'sidebar' },
    },
    {
      name: 'tourType',
      label: '行程類型',
      type: 'select',
      required: true,
      defaultValue: 'group',
      options: tourTypes.map((t) => ({ ...t })),
      admin: { position: 'sidebar' },
    },
    {
      name: 'partnerName',
      label: '合作旅行社（不對外顯示）',
      type: 'text',
      access: { read: staffOnly },
      admin: {
        position: 'sidebar',
        condition: (data) => data?.tourType === 'partner',
        description: '代售同業團時，記錄出團的旅行社，僅後台可見。',
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: '基本資訊',
          fields: [
            {
              name: 'destinations',
              label: '目的地',
              type: 'relationship',
              relationTo: 'destinations',
              hasMany: true,
              required: true,
            },
            {
              type: 'row',
              fields: [
                { name: 'days', label: '天數', type: 'number', required: true, min: 1 },
                { name: 'nights', label: '晚數', type: 'number', min: 0 },
                {
                  name: 'priceFrom',
                  label: '最低售價（每人）',
                  type: 'number',
                  min: 0,
                  admin: { description: '有團期時會自動取最低價；客製或自由行請手動填。' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'departureCity', label: '出發地', type: 'text', defaultValue: '桃園' },
                { name: 'airline', label: '航空公司', type: 'text' },
                { name: 'minGroupSize', label: '成團人數', type: 'number', min: 1 },
              ],
            },
            { name: 'heroImage', label: '主圖', type: 'upload', relationTo: 'media' },
            {
              name: 'gallery',
              label: '相簿',
              type: 'upload',
              relationTo: 'media',
              hasMany: true,
            },
            {
              name: 'summary',
              label: '行程摘要',
              type: 'textarea',
              admin: { description: '顯示在列表卡片與搜尋結果，建議 60–120 字。' },
            },
            {
              name: 'highlights',
              label: '行程特色',
              type: 'array',
              labels: { singular: '特色', plural: '特色' },
              fields: [{ name: 'text', label: '特色', type: 'text', required: true }],
            },
          ],
        },
        {
          label: '每日行程',
          fields: [
            {
              name: 'itinerary',
              label: '每日行程',
              type: 'array',
              labels: { singular: '天', plural: '天' },
              admin: {
                components: {
                  RowLabel: '/components/admin/DayRowLabel#DayRowLabel',
                },
              },
              fields: [
                { name: 'title', label: '標題（例：桃園 → 札幌 → 小樽運河）', type: 'text', required: true },
                { name: 'description', label: '內容', type: 'textarea' },
                {
                  type: 'row',
                  fields: [
                    { name: 'breakfast', label: '早餐', type: 'text' },
                    { name: 'lunch', label: '午餐', type: 'text' },
                    { name: 'dinner', label: '晚餐', type: 'text' },
                  ],
                },
                { name: 'hotel', label: '住宿', type: 'text' },
              ],
            },
          ],
        },
        {
          label: '團期與價格',
          fields: [
            {
              name: 'departures',
              label: '出團日期',
              type: 'array',
              labels: { singular: '團期', plural: '團期' },
              admin: {
                description: '客製包團與自由行可以不填。',
                initCollapsed: false,
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'date',
                      label: '出發日',
                      type: 'date',
                      required: true,
                      admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'yyyy/MM/dd' } },
                    },
                    {
                      name: 'status',
                      label: '狀態',
                      type: 'select',
                      required: true,
                      defaultValue: 'open',
                      options: departureStatuses.map((s) => ({ ...s })),
                    },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'price', label: '大人售價', type: 'number', required: true, min: 0 },
                    { name: 'childPrice', label: '兒童售價', type: 'number', min: 0 },
                    { name: 'singleSupplement', label: '單人房差', type: 'number', min: 0 },
                    { name: 'deposit', label: '訂金（每人）', type: 'number', min: 0 },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'seats', label: '團位', type: 'number', min: 0 },
                    { name: 'seatsLeft', label: '可售位', type: 'number', min: 0 },
                    { name: 'note', label: '備註', type: 'text' },
                  ],
                },
              ],
            },
            {
              name: 'departureSortKey',
              type: 'text',
              index: true,
              admin: { hidden: true },
            },
            {
              name: 'nextDeparture',
              label: '最近出發日',
              type: 'date',
              index: true,
              admin: { readOnly: true, description: '依團期自動計算。' },
            },
          ],
        },
        {
          label: '費用與注意事項',
          fields: [
            { name: 'includes', label: '費用包含', type: 'textarea' },
            { name: 'excludes', label: '費用不含', type: 'textarea' },
            { name: 'notes', label: '注意事項', type: 'textarea' },
            {
              name: 'pdf',
              label: '行程 PDF',
              type: 'upload',
              relationTo: 'media',
              filterOptions: { mimeType: { equals: 'application/pdf' } },
            },
          ],
        },
        { label: 'SEO', fields: [seoFields] },
      ],
    },
  ],
}
