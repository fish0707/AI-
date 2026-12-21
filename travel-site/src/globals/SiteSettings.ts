import type { GlobalConfig } from 'payload'
import type { TextFieldSingleValidation } from 'payload'
import { canEditContent } from '../access'

const hexColor: TextFieldSingleValidation = (value) =>
  !value || /^#[0-9a-fA-F]{6}$/.test(value) ? true : '請輸入 6 位數色碼，例如 #0e5a6b'

/** Company details shown in the header, footer and structured data. */
export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: '公司與網站設定',
  admin: { group: '系統' },
  access: { read: () => true, update: canEditContent },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: '品牌',
          fields: [
            { name: 'brandName', label: '品牌名稱', type: 'text', required: true, defaultValue: '旅行社名稱' },
            { name: 'tagline', label: '標語', type: 'text' },
            { name: 'logo', label: 'Logo', type: 'upload', relationTo: 'media' },
            {
              type: 'row',
              fields: [
                {
                  name: 'primaryColor',
                  label: '品牌主色',
                  type: 'text',
                  defaultValue: '#0e5a6b',
                  validate: hexColor,
                  admin: { description: '色碼，例如 #0e5a6b。用於選單、按鈕、標題。' },
                },
                {
                  name: 'accentColor',
                  label: '強調色',
                  type: 'text',
                  defaultValue: '#e8711a',
                  validate: hexColor,
                  admin: { description: '用於價格與主要行動按鈕。' },
                },
              ],
            },
            {
              name: 'brandStory',
              label: '品牌故事（首頁「關於我們」區塊）',
              type: 'textarea',
              admin: { description: '2–4 句話介紹公司特色、經營理念與服務對象。換行會分段。' },
            },
            { name: 'brandImage', label: '品牌形象照（首頁「關於我們」區塊）', type: 'upload', relationTo: 'media' },
            {
              name: 'defaultDescription',
              label: '網站預設描述（SEO）',
              type: 'textarea',
              maxLength: 160,
            },
          ],
        },
        {
          label: '公司與法規資訊',
          description: '依《發展觀光條例》及《旅行業管理規則》，這些資訊應公開於網站。',
          fields: [
            { name: 'companyName', label: '公司全名', type: 'text', required: true, defaultValue: '○○旅行社股份有限公司' },
            {
              type: 'row',
              fields: [
                { name: 'licenseNo', label: '旅行業執照字號', type: 'text', admin: { placeholder: '交觀甲字第0000號' } },
                { name: 'qualityAssuranceNo', label: '品保協會會員編號', type: 'text', admin: { placeholder: '品保北0000號' } },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'taxId', label: '統一編號', type: 'text' },
                { name: 'representative', label: '代表人', type: 'text' },
                { name: 'contactPerson', label: '聯絡人', type: 'text' },
              ],
            },
            {
              name: 'insurance',
              label: '履約保證保險與責任保險',
              type: 'textarea',
              admin: { placeholder: '本公司已投保履約保證保險新台幣○○○萬元（○○產物保險）；旅行業責任保險…' },
            },
          ],
        },
        {
          label: '聯絡方式',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'phone', label: '電話', type: 'text' },
                { name: 'fax', label: '傳真', type: 'text' },
                { name: 'email', label: 'Email', type: 'email' },
              ],
            },
            { name: 'address', label: '地址', type: 'text' },
            { name: 'businessHours', label: '營業時間', type: 'text', defaultValue: '週一至週五 09:00–18:00' },
            {
              type: 'row',
              fields: [
                { name: 'lineUrl', label: 'LINE 官方帳號網址', type: 'text', admin: { placeholder: 'https://lin.ee/xxxx' } },
                { name: 'facebookUrl', label: 'Facebook', type: 'text' },
                { name: 'instagramUrl', label: 'Instagram', type: 'text' },
              ],
            },
          ],
        },
        {
          label: '通知',
          fields: [
            {
              name: 'notifyEmails',
              label: '新詢問單通知信箱',
              type: 'text',
              admin: { description: '多個信箱用逗號分隔。需另外設定 RESEND_API_KEY 才會寄出。' },
            },
          ],
        },
      ],
    },
  ],
}
