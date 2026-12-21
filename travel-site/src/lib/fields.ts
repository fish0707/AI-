import type { Field } from 'payload'
import { formatSlug } from './slug'

export const slugField = (fallbackField = 'title'): Field => ({
  name: 'slug',
  label: '網址代稱',
  type: 'text',
  index: true,
  unique: true,
  admin: {
    position: 'sidebar',
    description: '網址的一部分，例如 /tours/hokkaido-5d。留白會用標題自動產生。',
  },
  hooks: { beforeValidate: [formatSlug(fallbackField)] },
})

export const publishedField: Field = {
  name: 'published',
  label: '公開上架',
  type: 'checkbox',
  defaultValue: true,
  index: true,
  admin: { position: 'sidebar' },
}

export const seoFields: Field = {
  name: 'seo',
  label: 'SEO 設定',
  type: 'group',
  admin: { description: '留白時使用標題與摘要。' },
  fields: [
    { name: 'title', label: '搜尋結果標題', type: 'text', maxLength: 70 },
    { name: 'description', label: '搜尋結果描述', type: 'textarea', maxLength: 160 },
  ],
}
