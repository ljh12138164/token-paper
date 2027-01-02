import { zValidator } from '@hono/zod-validator'
import {
  type ApiError,
  type CountRequest,
  type CountResponse,
  claudeModelIds,
  countRequestSchema,
  geminiModelIds
} from '@tokenizer-tool/contracts'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { current, sync } from './catalog'

type SecretBindings = {
  GEMINI_API_KEY: string
  ANTHROPIC_API_KEY?: string
  TURNSTILE_SECRET?: string
  TURNSTILE_HOSTNAMES?: string
  DAILY_COUNT_LIMIT?: string
}

type Bindings = CloudflareBindings & SecretBindings

const api = new Hono<{ Bindings: Bindings }>()
const allowedGeminiModels = new Set<string>(geminiModelIds)
const allowedClaudeModels = new Set<string>(claudeModelIds)
const countCacheTtlSeconds = 600
const turnstileAction = 'count_tokens'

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

function decodeMagicBytes(base64: string): Uint8Array | null {
  try {
    const slice = base64.slice(0, 24)
    const binary = atob(slice)
    return Uint8Array.from(binary, (c) => c.charCodeAt(0))
  } catch {
    return null
  }
}

function matchesMagicBytes(mediaType: string, bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false
  if (mediaType === 'application/pdf') {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46
  }
  if (mediaType === 'image/png') {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
  }
  if (mediaType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  }
  if (mediaType === 'image/gif') {
    return bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38
  }
  if (mediaType === 'image/webp') {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    )
  }
  return false
}

function validateFile(request: CountRequest) {
  if (!request.file) return null
  if (!supportedFileTypes.has(request.file.mediaType)) {
    return errorBody('unsupported_file', '该文件格式暂不支持官方计数')
  }
  const bytes = decodeMagicBytes(request.file.data)
  if (!bytes || !matchesMagicBytes(request.file.mediaType, bytes)) {
    return errorBody('invalid_file', '文件内容与声明的格式不匹配')
  }
  return null
}

async function verifyTurnstile(env: Bindings, token: string | undefined, remoteIp: string) {
  if (!env.TURNSTILE_SECRET) return true
  const allowedHosts = new Set(
    (env.TURNSTILE_HOSTNAMES ?? '')
      .split(',')
      .map((h) => h.trim())
      .filter(Boolean)
  )
  if (!token || token.length > 2048 || allowedHosts.size === 0) return false
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET,
        response: token,
        remoteip: remoteIp
      })
    })
    if (!res.ok) return false
    const result = (await res.json()) as {
      success?: boolean
      action?: string
      hostname?: string
    }
    return Boolean(
      result.success &&
        result.action === turnstileAction &&
        result.hostname &&
        allowedHosts.has(result.hostname)
    )
  } catch {
    return false
  }
}

// shortcut: KV daily counter is eventually consistent; upgrade to a Durable Object if strict atomic enforcement is needed under burst load.
async function checkDailyQuota(env: Bindings): Promise<boolean> {
  const rawLimit = env.DAILY_COUNT_LIMIT
  if (!rawLimit || !env.TOKEN_PAPER_MODELS) return true
  const max = Number.parseInt(rawLimit, 10)
  if (!Number.isFinite(max) || max <= 0) return true
  const key = `quota:count:${new Date().toISOString().slice(0, 10)}`
  const currentCount = Number.parseInt((await env.TOKEN_PAPER_MODELS.get(key)) ?? '0', 10) || 0
  if (currentCount >= max) return false
  await env.TOKEN_PAPER_MODELS.put(key, String(currentCount + 1), { expirationTtl: 172_800 })
  return true
}

async function hashCacheKey(request: CountRequest): Promise<Request> {
  const enc = new TextEncoder()
  const input = `${request.provider}\0${request.model}\0${request.text}\0${request.file?.mediaType ?? ''}\0${request.file?.data ?? ''}`
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(input))
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  return new Request(
    `https://cache.token-paper.internal/count/${request.provider}/${encodeURIComponent(request.model)}/${hex}`
  )
}

async function readCountCache(key: Request): Promise<CountResponse | null> {
  if (typeof caches === 'undefined' || !('default' in caches)) return null
  const hit = await (caches as CacheStorage & { default: Cache }).default.match(key)
  if (!hit) return null
  const data = (await hit.json()) as CountResponse
  return { ...data, cached: true }
}

async function writeCountCache(key: Request, payload: CountResponse): Promise<void> {
  if (typeof caches === 'undefined' || !('default' in caches)) return
  const response = new Response(JSON.stringify(payload), {
    headers: {
      'content-type': 'application/json',
      'cache-control': `public, max-age=${countCacheTtlSeconds}`
    }
  })
  await (caches as CacheStorage & { default: Cache }).default.put(key, response)
}

function parseCountRequest() {
  return zValidator('json', countRequestSchema, (result, context) => {
    if (!result.success) {
      return context.json(
        errorBody('invalid_request', result.error.issues[0]?.message ?? '请求格式无效'),
        400
      )
    }
  })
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

// Apply per-IP rate limiting strictly to upstream counting endpoints so catalog reads stay free.
api.use('/api/count/*', async (context, next) => {
  if (context.req.method === 'OPTIONS') return next()

  const actor = context.req.header('CF-Connecting-IP') ?? 'local'
  const { success } = await context.env.PROVIDER_RATE_LIMIT.limit({
    key: `${actor}:${context.req.path}`
  })
  if (!success) {
    context.header('Retry-After', '60')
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
api.get('/health', (context) =>
  context.json({
    status: 'ok',
    turnstile: Boolean(context.env.TURNSTILE_SECRET),
    claude: Boolean(context.env.ANTHROPIC_API_KEY)
  })
)

api.post('/api/count/gemini', parseCountRequest(), async (context) => {
  const request = context.req.valid('json')
  if (request.provider !== 'gemini') {
    return context.json(errorBody('provider_mismatch', 'provider 必须为 gemini'), 400)
  }
  const actor = context.req.header('CF-Connecting-IP') ?? 'local'
  if (!(await verifyTurnstile(context.env, request.turnstileToken, actor))) {
    return context.json(errorBody('turnstile_failed', '人机验证未通过，请刷新验证后重试'), 403)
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

  const cacheKey = await hashCacheKey(request)
  const cached = await readCountCache(cacheKey)
  if (cached) return context.json(cached)

  if (!(await checkDailyQuota(context.env))) {
    context.header('Retry-After', '3600')
    return context.json(
      errorBody('daily_quota_exceeded', '今日公共计数额度已用完，请明日再试'),
      429
    )
  }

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
    await writeCountCache(cacheKey, result)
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
})

api.post('/api/count/claude', parseCountRequest(), async (context) => {
  const request = context.req.valid('json')
  if (request.provider !== 'claude') {
    return context.json(errorBody('provider_mismatch', 'provider 必须为 claude'), 400)
  }
  if (!context.env.ANTHROPIC_API_KEY) {
    return context.json(
      errorBody('provider_not_configured', 'Claude 官方计数尚未配置服务端密钥'),
      503
    )
  }
  const actor = context.req.header('CF-Connecting-IP') ?? 'local'
  if (!(await verifyTurnstile(context.env, request.turnstileToken, actor))) {
    return context.json(errorBody('turnstile_failed', '人机验证未通过，请刷新验证后重试'), 403)
  }
  const catalog = await current(context.env)
  if (
    !(catalog?.claude?.some((row) => row.id === request.model) ?? false) &&
    !allowedClaudeModels.has(request.model)
  ) {
    return context.json(errorBody('model_not_allowed', '该 Claude 模型未启用'), 400)
  }
  const fileError = validateFile(request)
  if (fileError) return context.json(fileError, 400)

  const cacheKey = await hashCacheKey(request)
  const cached = await readCountCache(cacheKey)
  if (cached) return context.json(cached)

  if (!(await checkDailyQuota(context.env))) {
    context.header('Retry-After', '3600')
    return context.json(
      errorBody('daily_quota_exceeded', '今日公共计数额度已用完，请明日再试'),
      429
    )
  }

  const content: Array<Record<string, unknown>> = []
  if (request.file) {
    const isPdf = request.file.mediaType === 'application/pdf'
    content.push({
      type: isPdf ? 'document' : 'image',
      source: {
        type: 'base64',
        media_type: request.file.mediaType,
        data: request.file.data
      }
    })
  }
  if (request.text) content.push({ type: 'text', text: request.text })

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages/count_tokens', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': context.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2026-10-21'
      },
      body: JSON.stringify({
        model: request.model,
        messages: [{ role: 'user', content }]
      }),
      signal: AbortSignal.timeout(15_000)
    })

    if (!response.ok) {
      console.error(JSON.stringify({ provider: 'claude', status: response.status }))
      return context.json(errorBody('provider_error', 'Claude 暂时无法完成计数'), 502)
    }

    const payload = (await response.json()) as { input_tokens?: number }
    if (
      !Number.isInteger(payload.input_tokens) ||
      payload.input_tokens === undefined ||
      payload.input_tokens < 0
    ) {
      return context.json(
        errorBody('invalid_provider_response', 'Claude 返回了无法识别的结果'),
        502
      )
    }

    const result: CountResponse = {
      inputTokens: payload.input_tokens,
      mode: 'provider-estimate',
      model: request.model,
      provider: 'claude',
      timestamp: new Date().toISOString()
    }
    await writeCountCache(cacheKey, result)
    return context.json(result)
  } catch (error) {
    console.error(
      JSON.stringify({
        provider: 'claude',
        error: error instanceof Error ? error.name : 'unknown'
      })
    )
    return context.json(errorBody('provider_unavailable', 'Claude 请求超时或网络不可用'), 504)
  }
})

export default api
