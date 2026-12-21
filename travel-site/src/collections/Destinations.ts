import type { CollectionConfig } from 'payload'
import { canEditContent } from '../access'
import { slugField } from '../lib/fields'
import { regions } from '../lib/options'

export const Destinations: CollectionConfig = {
  slug: 'destinations',
  labels: { singular: '目的地', plural: '目的地' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'region', 'order'],
    group: '行程',
  },
  defaultSort: 'order',
  access: {
    read: () => true,
    create: canEditContent,
    update: canEditContent,
    delete: canEditContent,
  },
  fields: [
    { name: 'name', label: '名稱', type: 'text', required: true },
    slugField('name'),
    {
      name: 'region',
      label: '區域',
      type: 'select',
      required: true,
      options: regions.map((r) => ({ ...r })),
    },
    { name: 'heroImage', label: '主圖', type: 'upload', relationTo: 'media' },
    { name: 'intro', label: '簡介', type: 'textarea' },
    {
      name: 'order',
      label: '排序',
      type: 'number',
      defaultValue: 100,
      admin: { position: 'sidebar', description: '數字越小越前面。' },
    },
  ],
}
