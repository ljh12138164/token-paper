import { zValidator } from '@hono/zod-validator'
import {
  type ApiError,
  type CountRequest,
  type CountResponse,
  countRequestSchema,
  geminiModelIds
} from '@tokenizer-tool/contracts'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { current, sync } from './catalog'

type SecretBindings = {
  GEMINI_API_KEY: string
}

type Bindings = CloudflareBindings & SecretBindings

const api = new Hono<{ Bindings: Bindings }>()
const allowedGeminiModels = new Set<string>(geminiModelIds)

const supportedFileTypes = new Set([
  'application/pdf',
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp'
])

function errorBody(code: string, message: string): ApiError {
  return { error: { code, message } }
}

function validateFile(request: CountRequest) {
  if (!request.file) return null
  if (!supportedFileTypes.has(request.file.mediaType)) {
    return errorBody('unsupported_file', '该文件格式暂不支持官方计数')
  }
  return null
}

api.use(
  '/api/*',
  bodyLimit({
    maxSize: 8 * 1024 * 1024,
    onError: (context) => context.json(errorBody('body_too_large', '请求正文超过 8 MiB 限制'), 413)
  })
)

api.use('/api/*', async (context, next) => {
  const origin = context.req.header('Origin')
  const allowedOrigins = context.env.ALLOWED_ORIGINS.split(',').map((value) => value.trim())
  if (origin && !allowedOrigins.includes(origin)) {
    return context.json(errorBody('origin_not_allowed', '请求来源不在允许列表中'), 403)
  }

  await next()

  if (origin && allowedOrigins.includes(origin)) {
    context.header('Access-Control-Allow-Origin', origin)
  }
  context.header('Vary', 'Origin')
  context.header('Cache-Control', 'no-store')
})

api.use('/api/*', async (context, next) => {
  if (context.req.method === 'OPTIONS') return next()

  const actor = context.req.header('CF-Connecting-IP') ?? 'local'
  const { success } = await context.env.PROVIDER_RATE_LIMIT.limit({
    key: `${actor}:${context.req.path}`
  })
  if (!success) {
    return context.json(errorBody('rate_limited', '请求过于频繁，请稍后再试'), 429)
  }
  return next()
})

api.options('/api/*', (context) => {
  const origin = context.req.header('Origin')
  const allowedOrigins = context.env.ALLOWED_ORIGINS.split(',').map((value) => value.trim())
  if (origin && allowedOrigins.includes(origin)) {
    context.header('Access-Control-Allow-Origin', origin)
  }
  context.header('Access-Control-Allow-Headers', 'Content-Type')
  context.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  context.header('Access-Control-Max-Age', '86400')
  return context.body(null, 204)
})

api.post('/internal/sync', (c) => sync(c.req.raw, c.env))
api.get('/api/catalog', async (c) => c.json(await current(c.env)))
api.get('/health', (context) => context.json({ status: 'ok' }))

api.post(
  '/api/count/gemini',
  zValidator('json', countRequestSchema, (result, context) => {
    if (!result.success) {
      return context.json(
        errorBody('invalid_request', result.error.issues[0]?.message ?? '请求格式无效'),
        400
      )
    }
  }),
  async (context) => {
    const request = context.req.valid('json')
    if (request.provider !== 'gemini') {
      return context.json(errorBody('provider_mismatch', 'provider 必须为 gemini'), 400)
    }
    const catalog = await current(context.env)
    if (
      !(
        catalog?.gemini.some((row) => row.id === request.model) ??
        allowedGeminiModels.has(request.model)
      ) &&
      !allowedGeminiModels.has(request.model)
    ) {
      return context.json(errorBody('model_not_allowed', '该 Gemini 模型未启用'), 400)
    }
    const fileError = validateFile(request)
    if (fileError) return context.json(fileError, 400)

    const parts: Array<Record<string, unknown>> = []
    if (request.text) parts.push({ text: request.text })
    if (request.file) {
      parts.push({
        inline_data: {
          mime_type: request.file.mediaType,
          data: request.file.data
        }
      })
    }

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(request.model)}:countTokens`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-goog-api-key': context.env.GEMINI_API_KEY
          },
          body: JSON.stringify({ contents: [{ role: 'user', parts }] }),
          signal: AbortSignal.timeout(15_000)
        }
      )

      if (!response.ok) {
        console.error(JSON.stringify({ provider: 'gemini', status: response.status }))
        return context.json(errorBody('provider_error', 'Gemini 暂时无法完成计数'), 502)
      }

      const payload = (await response.json()) as { totalTokens?: number }
      if (
        !Number.isInteger(payload.totalTokens) ||
        payload?.totalTokens === undefined ||
        payload.totalTokens < 0
      ) {
        return context.json(
          errorBody('invalid_provider_response', 'Gemini 返回了无法识别的结果'),
          502
        )
      }

      const result: CountResponse = {
        inputTokens: payload.totalTokens,
        mode: 'provider-estimate',
        model: request.model,
        provider: 'gemini',
        timestamp: new Date().toISOString()
      }
      return context.json(result)
    } catch (error) {
      console.error(
        JSON.stringify({
          provider: 'gemini',
          error: error instanceof Error ? error.name : 'unknown'
        })
      )
      return context.json(errorBody('provider_unavailable', 'Gemini 请求超时或网络不可用'), 504)
    }
  }
)

export default api
