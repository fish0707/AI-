import type { CollectionConfig } from 'payload'
import { canEditContent, publishedOrLoggedIn } from '../access'
import { publishedField, seoFields, slugField } from '../lib/fields'

export const Articles: CollectionConfig = {
  slug: 'articles',
  labels: { singular: '旅遊文章', plural: '旅遊文章' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'publishedAt', 'published'],
    group: '內容',
  },
  defaultSort: '-publishedAt',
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
      name: 'publishedAt',
      label: '發布日期',
      type: 'date',
      defaultValue: () => new Date().toISOString(),
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayOnly' } },
    },
    { name: 'cover', label: '封面圖', type: 'upload', relationTo: 'media' },
    { name: 'excerpt', label: '摘要', type: 'textarea', maxLength: 200 },
    { name: 'content', label: '內文', type: 'richText' },
    {
      name: 'destinations',
      label: '相關目的地',
      type: 'relationship',
      relationTo: 'destinations',
      hasMany: true,
      admin: { position: 'sidebar' },
    },
    seoFields,
  ],
}
