import type { CollectionConfig } from 'payload'
import { canEditContent } from '../access'
import { publishedField, slugField } from '../lib/fields'
import { publishedOrLoggedIn } from '../access'

/** Static pages such as 關於我們、隱私權政策、旅遊契約、取消退費規定. */
export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: { singular: '靜態頁面', plural: '靜態頁面' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'showInFooter'],
    group: '內容',
  },
  access: {
    read: publishedOrLoggedIn,
    create: canEditContent,
    update: canEditContent,
    delete: canEditContent,
  },
  fields: [
    { name: 'title', label: '標題', type: 'text', required: true },
    slugField('title'),
    publishedField,
    {
      name: 'showInFooter',
      label: '顯示在頁尾連結',
      type: 'checkbox',
      defaultValue: true,
      admin: { position: 'sidebar' },
    },
    { name: 'content', label: '內容', type: 'richText' },
  ],
}
