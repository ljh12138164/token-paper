import { z } from 'zod'

const limit = z.number().int().positive().max(100_000_000)
const base = z.object({ contextWindow: limit, maxOutput: limit, maxInput: limit.optional() })
const extraModel = base.extend({
  id: z.string().regex(/^[a-z0-9][a-z0-9.-]{1,48}$/),
  provider: z.enum(['qwen', 'glm', 'kimi']),
  label: z.string().min(1).max(60),
  repository: z.string().regex(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/),
  revision: z.string().regex(/^[0-9a-f]{40}$/)
})
const claudeModel = base.extend({
  id: z.string().regex(/^claude-[a-z0-9.-]{1,48}$/),
  label: z.string().min(1).max(60)
})
const pricingTierSchema = z.object({
  maxInput: z.number().int().positive().max(100_000_000).nullable(),
  label: z.string().min(1).max(40),
  input: z.number().min(0).max(500),
  cache: z.number().min(0).max(500).nullable().optional(),
  output: z.number().min(0).max(500)
})
const livePriceEntrySchema = z.object({
  tiers: z.array(pricingTierSchema).min(1).max(6),
  cacheWriteMult: z.number().min(1).max(5).optional(),
  sourceUrl: z.string().url().max(300).optional()
})
const unverifiedItem = z.object({
  provider: z.string().min(1).max(32),
  id: z.string().min(1).max(100),
  reason: z.string().min(1).max(200),
  source: z.string().url().max(300)
})
const local = z.object({
  gpt: z
    .array(
      base.extend({
        id: z.string().regex(/^gpt-[56](?:\.\d+)?-[a-z0-9-]{1,40}$/),
        encoding: z.literal('o200k_base').optional(),
        encodingVerified: z.boolean().optional()
      })
    )
    .min(1)
    .max(24),
  deepseek: z
    .array(
      base.extend({
        id: z.enum(['deepseek-flash', 'deepseek-v4-pro']),
        repository: z.string().regex(/^DeepSeek-V[\d.]+-(?:Flash|Pro)(?:-\d+)?$/),
        revision: z.string().regex(/^[0-9a-f]{40}$/)
      })
    )
    .length(2),
  extra: z.array(extraModel).max(20).optional(),
  claude: z.array(claudeModel).max(20).optional(),
  pricing: z.record(z.string().min(1).max(80), livePriceEntrySchema).optional(),
  unverified: z.array(unverifiedItem).max(50).optional()
})
const catalogSchema = local.extend({
  gemini: z
    .array(base.extend({ id: z.string().regex(/^gemini-[a-z0-9.-]{1,65}$/) }))
    .min(1)
    .max(40),
  updated: z.string().datetime()
})
type Catalog = z.infer<typeof catalogSchema>
type Env = { TOKEN_PAPER_MODELS: KVNamespace; GEMINI_API_KEY: string; CATALOG_SYNC_KEY: string }
export async function current(env: Env) {
  if (!env.TOKEN_PAPER_MODELS) return null
  const result = catalogSchema.safeParse(await env.TOKEN_PAPER_MODELS.get('active', 'json'))
  return result.success ? result.data : null
}
const redirected = new Set([
  'gemini-2.5-pro',
  'gemini-2.5-flash',
  'gemini-3.5-flash',
  'gemini-3.7-flash'
])
async function google(key: string) {
  const headers = { 'x-goog-api-key': key, 'content-type': 'application/json' }
  const api = 'https://generativelanguage.googleapis.com/v1beta/models'
  const response = await fetch(api + '?pageSize=1000', {
    headers,
    signal: AbortSignal.timeout(12000)
  })
  if (!response.ok) throw Error('list ' + response.status)
  const { models, nextPageToken } = (await response.json()) as {
    models: {
      name: string
      inputTokenLimit: number
      outputTokenLimit: number
      supportedGenerationMethods: string[]
    }[]
    nextPageToken?: string
  }
  if (nextPageToken) throw Error('incomplete listing')
  const candidates = models.filter(
    (m) =>
      /^models\/gemini-(?:[3-9]\d*(?:\.\d+)?-(?:flash(?:-lite)?|pro|carbon|hydrogen|neon)(?:-preview)?|helium)$/.test(
        m.name
      ) &&
      !redirected.has(m.name.slice(7)) &&
      m.supportedGenerationMethods.includes('countTokens')
  )
  if (!candidates.length || candidates.length > 35)
    throw Error('unexpected model count ' + candidates.length)
  const ok: Catalog['gemini'] = []
  for (const model of candidates) {
    const id = model.name.slice(7)
    const r = await fetch(api + '/' + id + ':countTokens', {
      method: 'POST',
      headers,
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Hello 世界' }] }] }),
      signal: AbortSignal.timeout(9000)
    })
    if ([400, 403, 404].includes(r.status)) {
      await r.body?.cancel()
      continue
    }
    if (!r.ok) throw Error('probe ' + r.status)
    const data = (await r.json()) as { totalTokens: number }
    if (!Number.isSafeInteger(data.totalTokens) || data.totalTokens < 1)
      throw Error('invalid count')
    ok.push({ id, contextWindow: model.inputTokenLimit, maxOutput: model.outputTokenLimit })
  }
  return ok.sort((a, b) => a.id.localeCompare(b.id))
}
export function guard(previous: Catalog | null, next: Catalog) {
  for (const key of ['gpt', 'deepseek', 'gemini'] as const) {
    const rows = next[key]
    if (
      new Set(rows.map((m) => m.id)).size !== rows.length ||
      rows.some((m) => m.maxOutput > m.contextWindow || (m.maxInput ?? 0) > m.contextWindow)
    )
      throw Error('invalid limits or duplicates: ' + key)
    const before = previous?.[key] ?? []
    if (
      before.filter((old) => !rows.some((m) => m.id === old.id)).length >
      Math.max(1, Math.floor(before.length / 3))
    )
      throw Error('mass removal: ' + key)
  }
  if (next.extra) {
    if (
      new Set(next.extra.map((m) => m.id)).size !== next.extra.length ||
      next.extra.some((m) => m.maxOutput > m.contextWindow || (m.maxInput ?? 0) > m.contextWindow)
    )
      throw Error('invalid limits or duplicates: extra')
  }
  if (next.claude) {
    if (
      new Set(next.claude.map((m) => m.id)).size !== next.claude.length ||
      next.claude.some((m) => m.maxOutput > m.contextWindow || (m.maxInput ?? 0) > m.contextWindow)
    )
      throw Error('invalid limits or duplicates: claude')
  }
  if (next.pricing) {
    for (const [id, entry] of Object.entries(next.pricing)) {
      const prevEntry = previous?.pricing?.[id]
      const oldIn = prevEntry?.tiers[0]?.input ?? 0
      const newIn = entry.tiers[0]?.input ?? 0
      if (oldIn > 0 && (newIn <= 0 || newIn > oldIn * 10)) {
        throw Error('suspicious price jump: ' + id)
      }
    }
  }
}
export async function sync(request: Request, env: Env) {
  if (
    !env.CATALOG_SYNC_KEY ||
    request.headers.get('Authorization') !== 'Bearer ' + env.CATALOG_SYNC_KEY
  )
    return new Response(null, { status: 403 })
  const kv = env.TOKEN_PAPER_MODELS
  try {
    const body = (await request.json()) as { rollback?: string }
    const old = await current(env)
    if (body.rollback) {
      if (!old || old.updated !== body.rollback)
        return new Response('stale rollback', { status: 409 })
      const backup = catalogSchema.parse(await kv.get('backup', 'json'))
      await kv.put('active', JSON.stringify(backup))
      return Response.json({ restored: backup.updated })
    }
    const input = local.parse(body)
    const next = catalogSchema.parse({
      ...input,
      gemini: await google(env.GEMINI_API_KEY),
      updated: new Date().toISOString()
    })
    guard(old, next)
    if (old && JSON.stringify({ ...next, updated: old.updated }) === JSON.stringify(old))
      return Response.json({ changed: false, catalog: old })
    if (old) await kv.put('backup', JSON.stringify(old))
    await kv.put('active', JSON.stringify(next))
    return Response.json({ changed: true, canRollback: !!old, catalog: next })
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message.slice(0, 180) : 'sync failed' },
      { status: 502 }
    )
  }
}
