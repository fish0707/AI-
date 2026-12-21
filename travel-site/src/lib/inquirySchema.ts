import { z } from 'zod'

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `最多 ${max} 個字`)
    .optional()
    .transform((v) => (v ? v : undefined))

const optionalCount = z
  .string()
  .optional()
  .transform((v) => (v ? Number(v) : undefined))
  .pipe(z.number().int().min(0).max(500).optional())

export const inquirySchema = z.object({
  type: z.enum(['tour', 'custom', 'contact']),
  tour: optionalText(200),
  tourTitle: optionalText(200),
  departureDate: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式不正確').optional()),
  name: z.string().trim().min(1, '請填寫姓名').max(50),
  phone: z
    .string()
    .trim()
    .min(1, '請填寫電話')
    .regex(/^[0-9+\-()#\s]{8,20}$/, '電話格式不正確'),
  email: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(z.email('Email 格式不正確').optional()),
  lineId: optionalText(50),
  contactTime: optionalText(50),
  adults: optionalCount,
  children: optionalCount,
  destination: optionalText(100),
  travelPeriod: optionalText(100),
  days: optionalText(20),
  budget: optionalText(50),
  organization: optionalText(100),
  message: optionalText(2000),
  consent: z.literal('on', { error: '請閱讀並同意個人資料蒐集告知事項' }),
}).superRefine((data, ctx) => {
  if (data.type === 'custom' && !data.destination) {
    ctx.addIssue({ code: 'custom', path: ['destination'], message: '請填寫想去的地方' })
  }
  if (data.type === 'contact' && !data.message) {
    ctx.addIssue({ code: 'custom', path: ['message'], message: '請填寫想詢問的內容' })
  }
})

export type InquiryInput = z.infer<typeof inquirySchema>

export type InquiryState = {
  ok: boolean
  message?: string
  errors?: Partial<Record<keyof InquiryInput | 'form', string>>
}
