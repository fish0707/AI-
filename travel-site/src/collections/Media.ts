import type { CollectionConfig } from 'payload'
import { canEditContent, isLoggedIn } from '../access'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: '圖片與檔案', plural: '圖片與檔案' },
  admin: { group: '內容' },
  access: {
    read: () => true,
    create: isLoggedIn,
    update: isLoggedIn,
    delete: canEditContent,
  },
  fields: [
    {
      name: 'alt',
      label: '替代文字',
      type: 'text',
      required: true,
      admin: { description: '描述圖片內容，給視障者與搜尋引擎使用，例如「北海道富良野薰衣草花田」。' },
    },
  ],
  upload: {
    // Image resizing (sharp) is not available on Cloudflare Workers.
    crop: false,
    focalPoint: false,
    mimeTypes: ['image/*', 'application/pdf'],
  },
}
