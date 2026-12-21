import type { GlobalConfig } from 'payload'
import { canEditContent } from '../access'

export const Homepage: GlobalConfig = {
  slug: 'homepage',
  label: '首頁設定',
  admin: { group: '內容' },
  access: { read: () => true, update: canEditContent },
  fields: [
    {
      name: 'slides',
      label: '主視覺輪播',
      type: 'array',
      maxRows: 6,
      labels: { singular: '輪播', plural: '輪播' },
      fields: [
        { name: 'image', label: '圖片', type: 'upload', relationTo: 'media' },
        { name: 'title', label: '標題', type: 'text', required: true },
        { name: 'subtitle', label: '副標題', type: 'text' },
        { name: 'link', label: '連結', type: 'text', admin: { placeholder: '/tours?destination=hokkaido' } },
      ],
    },
    {
      name: 'featuredTours',
      label: '精選行程（留白則顯示勾選「首頁精選」的行程）',
      type: 'relationship',
      relationTo: 'tours',
      hasMany: true,
    },
    {
      name: 'promises',
      label: '服務特色',
      type: 'array',
      maxRows: 4,
      fields: [
        { name: 'title', label: '標題', type: 'text', required: true },
        { name: 'text', label: '說明', type: 'textarea' },
      ],
    },
  ],
}
