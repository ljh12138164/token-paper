import { z } from 'zod'

export const providerSchema = z.literal('gemini')

export const geminiModelIds = [
  'gemini-3.7-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.1-pro-preview',
  'gemini-3.1-flash-lite',
  'gemini-2.5-pro',
  'gemini-2.5-flash'
] as const

export const providerFileSchema = z.object({
  data: z.string().min(1).max(5_600_000),
  mediaType: z.string().min(1).max(100),
  name: z.string().min(1).max(160)
})

export const countRequestSchema = z
  .object({
    file: providerFileSchema.optional(),
    model: z.string().min(1).max(120),
    provider: providerSchema,
    text: z.string().max(1_000_000).default('')
  })
  .refine((value) => value.text.length > 0 || value.file, {
    message: '请输入文本或选择文件'
  })

export const countResponseSchema = z.object({
  inputTokens: z.number().int().nonnegative(),
  mode: z.literal('provider-estimate'),
  model: z.string(),
  provider: providerSchema,
  timestamp: z.string()
})

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string()
  })
})

export type CountRequest = z.infer<typeof countRequestSchema>
export type CountResponse = z.infer<typeof countResponseSchema>
export type ApiError = z.infer<typeof apiErrorSchema>
export type GeminiModelId = (typeof geminiModelIds)[number]
