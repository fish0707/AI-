import type { CollectionConfig } from 'payload'
import { canHandleInquiries, isAdmin } from '../access'
import { inquiryStatuses, inquiryTypes } from '../lib/options'

/**
 * Leads from the public site. Visitors never write here directly: the site's server
 * action validates the form and creates the document with overrideAccess.
 */
export const Inquiries: CollectionConfig = {
  slug: 'inquiries',
  labels: { singular: '詢問單', plural: '詢問單' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['createdAt', 'type', 'name', 'phone', 'tour', 'status', 'assignee'],
    listSearchableFields: ['name', 'phone', 'email'],
    group: '客戶',
  },
  defaultSort: '-createdAt',
  access: {
    create: () => false,
    read: canHandleInquiries,
    update: canHandleInquiries,
    delete: isAdmin,
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'type',
          label: '類型',
          type: 'select',
          required: true,
          options: inquiryTypes.map((t) => ({ ...t })),
        },
        {
          name: 'status',
          label: '處理狀態',
          type: 'select',
          required: true,
          defaultValue: 'new',
          index: true,
          options: inquiryStatuses.map((s) => ({ ...s })),
        },
        {
          name: 'assignee',
          label: '負責業務',
          type: 'relationship',
          relationTo: 'users',
        },
      ],
    },
    {
      type: 'collapsible',
      label: '聯絡資料',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'name', label: '姓名', type: 'text', required: true },
            { name: 'phone', label: '電話', type: 'text', required: true },
            { name: 'email', label: 'Email', type: 'email' },
            { name: 'lineId', label: 'LINE ID', type: 'text' },
          ],
        },
        {
          name: 'contactTime',
          label: '方便聯絡時段',
          type: 'text',
        },
      ],
    },
    {
      type: 'collapsible',
      label: '需求內容',
      fields: [
        { name: 'tour', label: '詢問行程', type: 'relationship', relationTo: 'tours' },
        {
          type: 'row',
          fields: [
            {
              name: 'departureDate',
              label: '出發日',
              type: 'date',
              admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'yyyy/MM/dd' } },
            },
            { name: 'adults', label: '大人', type: 'number', min: 0 },
            { name: 'children', label: '兒童', type: 'number', min: 0 },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'destination', label: '想去的地方', type: 'text' },
            { name: 'travelPeriod', label: '預計出發時間', type: 'text' },
            { name: 'days', label: '天數', type: 'text' },
            { name: 'budget', label: '每人預算', type: 'text' },
          ],
        },
        { name: 'organization', label: '公司／團體名稱', type: 'text' },
        { name: 'message', label: '需求說明', type: 'textarea' },
      ],
    },
    { name: 'staffNote', label: '內部備註', type: 'textarea' },
    {
      type: 'collapsible',
      label: '個資同意紀錄',
      admin: { initCollapsed: true },
      fields: [
        { name: 'consent', label: '同意個資蒐集', type: 'checkbox', admin: { readOnly: true } },
        { name: 'consentAt', label: '同意時間', type: 'date', admin: { readOnly: true } },
        { name: 'sourceUrl', label: '來源頁面', type: 'text', admin: { readOnly: true } },
        { name: 'ip', label: 'IP', type: 'text', admin: { readOnly: true } },
        { name: 'userAgent', label: '瀏覽器', type: 'text', admin: { readOnly: true } },
      ],
    },
  ],
}
