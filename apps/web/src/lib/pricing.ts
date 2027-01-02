export type PricingTier = {
  /** Inclusive lower bound of per-request total input tokens. */
  minInputTokens: number
  /** Inclusive upper bound of per-request total input tokens (null = no upper cap). */
  maxInputTokens: number | null
  label: string
  /** Decimal strings representing USD per 1M tokens. Null means unverified/unknown. */
  inputRate: string | null
  cacheReadRate: string | null
  outputRate: string | null
}

export type ModelPricingRecord = {
  provider: string
  modelId: string
  currency: 'USD'
  unit: '1M_TOKENS'
  effectiveAt: string
  verifiedAt: string | null
  sourceUrl: string
  verified: boolean
  pricingVersion: string
  note?: string
  tiers: PricingTier[]
}

export const PRICING_CATALOG_VERSION = '2027-01-02-v1'

export const VERSIONED_PRICE_TABLE: Record<string, ModelPricingRecord> = {
  'gpt-6.3-astra': {
    provider: 'openai',
    modelId: 'gpt-6.3-astra',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-01',
    verifiedAt: '2027-01-01',
    sourceUrl: 'https://openai.com/api/pricing/',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: '单次总输入 > 272,000 Token 时整次按长上下文档计费',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: 272_000,
        label: '短上下文 (≤272K)',
        inputRate: '8',
        cacheReadRate: '0.4',
        outputRate: '40'
      },
      {
        minInputTokens: 272_001,
        maxInputTokens: null,
        label: '长上下文 (>272K)',
        inputRate: '16',
        cacheReadRate: '0.8',
        outputRate: '60'
      }
    ]
  },
  'gpt-6.2-sol': {
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-01',
    verifiedAt: '2027-01-01',
    sourceUrl: 'https://openai.com/api/pricing/',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: '单次总输入 > 272,000 Token 时整次按长上下文档计费',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: 272_000,
        label: '短上下文 (≤272K)',
        inputRate: '2',
        cacheReadRate: '0.1',
        outputRate: '10'
      },
      {
        minInputTokens: 272_001,
        maxInputTokens: null,
        label: '长上下文 (>272K)',
        inputRate: '4',
        cacheReadRate: '0.2',
        outputRate: '15'
      }
    ]
  },
  'gpt-6.1-terra': {
    provider: 'openai',
    modelId: 'gpt-6.1-terra',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://openai.com/api/pricing/',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: '单次总输入 > 272,000 Token 时整次按长上下文档计费',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: 272_000,
        label: '短上下文 (≤272K)',
        inputRate: '1',
        cacheReadRate: '0.05',
        outputRate: '5'
      },
      {
        minInputTokens: 272_001,
        maxInputTokens: null,
        label: '长上下文 (>272K)',
        inputRate: '2',
        cacheReadRate: '0.1',
        outputRate: '7.5'
      }
    ]
  },
  'gpt-6-luna': {
    provider: 'openai',
    modelId: 'gpt-6-luna',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://openai.com/api/pricing/',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: '单次总输入 > 272,000 Token 时整次按长上下文档计费',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: 272_000,
        label: '短上下文 (≤272K)',
        inputRate: '0.1',
        cacheReadRate: '0.01',
        outputRate: '0.5'
      },
      {
        minInputTokens: 272_001,
        maxInputTokens: null,
        label: '长上下文 (>272K)',
        inputRate: '0.2',
        cacheReadRate: '0.02',
        outputRate: '0.75'
      }
    ]
  },
  'deepseek-flash': {
    provider: 'deepseek',
    modelId: 'deepseek-flash',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing/',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: '按 DeepSeek-V4.1-Flash-1214 官方高峰价计费；非高峰/周末/中国法定节假日 5 折（输入 $0.15 / 缓存 $0.003 / 输出 $0.60）',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '标准价（高峰）',
        inputRate: '0.3',
        cacheReadRate: '0.006',
        outputRate: '1.2'
      }
    ]
  },
  'deepseek-v4-pro': {
    provider: 'deepseek',
    modelId: 'deepseek-v4-pro',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing/',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: '按 DeepSeek-V4-Pro-0813 官方高峰价计费；非高峰/周末/中国法定节假日 5 折（输入 $0.66 / 缓存 $0.022 / 输出 $1.98）',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '标准价（高峰）',
        inputRate: '1.32',
        cacheReadRate: '0.044',
        outputRate: '3.96'
      }
    ]
  },
  'qwen-3.5': {
    provider: 'qwen',
    modelId: 'qwen-3.5',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: null,
    sourceUrl: 'https://help.aliyun.com/zh/model-studio/model-pricing',
    verified: false,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: '系列别名覆盖多个子档位（Flash $0.1/$0.4、Plus $0.4/$2.4、397B $0.6/$3.6），请按具体规格填写本机假设价',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '待核实',
        inputRate: null,
        cacheReadRate: null,
        outputRate: null
      }
    ]
  },
  'glm-5': {
    provider: 'glm',
    modelId: 'glm-5',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: null,
    sourceUrl: 'https://open.bigmodel.cn/pricing',
    verified: false,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: '系列别名覆盖多个子档位（Flash $0.15/$0.5、旗舰约 $1.4/$4.4），请按具体规格填写本机假设价',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '待核实',
        inputRate: null,
        cacheReadRate: null,
        outputRate: null
      }
    ]
  },
  'kimi-k3': {
    provider: 'kimi',
    modelId: 'kimi-k3',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: null,
    sourceUrl: 'https://platform.moonshot.cn/docs/pricing/chat',
    verified: false,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: '系列别名覆盖多个子档位（标准/Pro 约 $2–$3 输入、$15 输出），请按具体规格填写本机假设价',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '待核实',
        inputRate: null,
        cacheReadRate: null,
        outputRate: null
      }
    ]
  }
}

export type RateOverride = {
  inputRate?: string | null
  cacheReadRate?: string | null
  outputRate?: string | null
}

export type BillInput = {
  /** Total input tokens per request (includes cachedReadTokens). */
  totalInputTokens: number
  /** Cached input tokens read per request (0 <= C <= I). */
  cachedReadTokens: number
  /** Output tokens per request. */
  outputTokens: number
  /** Requests per day. */
  requestsPerDay: number
  /** Active days in billing period. */
  days: number
  /** Optional model context window ceiling to guard impossible predictions. */
  contextWindow?: number
  maxOutput?: number
  override?: RateOverride
}

export type BillResult = {
  valid: boolean
  error?: string
  tierLabel: string
  pricingVersion: string
  verified: boolean
  isLocalAssumption: boolean
  uncachedInputTokens: number
  cachedReadTokens: number
  outputTokens: number
  totalRequests: number
  perRequest: {
    uncachedInput: number | null
    cacheRead: number | null
    output: number | null
    knownSubtotal: number
    total: number | null
  }
  monthly: {
    uncachedInput: number | null
    cacheRead: number | null
    output: number | null
    knownSubtotal: number
    total: number | null
  }
  missingRates: Array<'inputRate' | 'cacheReadRate' | 'outputRate'>
  warnings: string[]
}

function parseNonNegativeRate(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined || raw.trim() === '') return null
  const num = Number(raw)
  if (!Number.isFinite(num) || num < 0) return null
  return num
}

function isNonNegativeSafeInt(n: number): boolean {
  return Number.isSafeInteger(n) && n >= 0
}

export function selectPricingTier(
  record: ModelPricingRecord,
  totalInputTokens: number
): PricingTier {
  const matched = record.tiers.find(
    (tier) =>
      totalInputTokens >= tier.minInputTokens &&
      (tier.maxInputTokens === null || totalInputTokens <= tier.maxInputTokens)
  )
  return matched ?? record.tiers[record.tiers.length - 1]
}

export function getPriceRecord(modelId: string): ModelPricingRecord {
  return (
    VERSIONED_PRICE_TABLE[modelId] ?? {
      provider: 'custom',
      modelId,
      currency: 'USD',
      unit: '1M_TOKENS',
      effectiveAt: '2027-01-01',
      verifiedAt: null,
      sourceUrl: '',
      verified: false,
      pricingVersion: PRICING_CATALOG_VERSION,
      note: '暂无官方价表记录',
      tiers: [
        {
          minInputTokens: 0,
          maxInputTokens: null,
          label: '未知单价',
          inputRate: null,
          cacheReadRate: null,
          outputRate: null
        }
      ]
    }
  )
}

/**
 * Compute per-request and monthly API cost without mutating the public price table.
 * Unknown rates stay null so they are never misleadingly displayed as free ($0).
 */
export function calculateApiBill(record: ModelPricingRecord, input: BillInput): BillResult {
  const base: BillResult = {
    valid: false,
    tierLabel: '',
    pricingVersion: record.pricingVersion,
    verified: record.verified,
    isLocalAssumption: false,
    uncachedInputTokens: 0,
    cachedReadTokens: 0,
    outputTokens: 0,
    totalRequests: 0,
    perRequest: {
      uncachedInput: null,
      cacheRead: null,
      output: null,
      knownSubtotal: 0,
      total: null
    },
    monthly: { uncachedInput: null, cacheRead: null, output: null, knownSubtotal: 0, total: null },
    missingRates: [],
    warnings: []
  }

  const { totalInputTokens, cachedReadTokens, outputTokens, requestsPerDay, days } = input
  if (
    !isNonNegativeSafeInt(totalInputTokens) ||
    !isNonNegativeSafeInt(cachedReadTokens) ||
    !isNonNegativeSafeInt(outputTokens) ||
    !isNonNegativeSafeInt(requestsPerDay) ||
    !isNonNegativeSafeInt(days)
  ) {
    return { ...base, error: '用量参数必须为非负整数' }
  }
  if (cachedReadTokens > totalInputTokens) {
    return { ...base, error: '缓存读取量不能超过单次总输入 Token' }
  }
  if (input.maxOutput !== undefined && outputTokens > input.maxOutput) {
    return { ...base, error: '输出超过模型最大输出限制' }
  }
  if (input.contextWindow !== undefined && totalInputTokens > input.contextWindow - outputTokens) {
    return {
      ...base,
      error: `单次输入与输出之和超过模型上下文上限（${input.contextWindow.toLocaleString('zh-CN')}）`
    }
  }

  const tier = selectPricingTier(record, totalInputTokens)
  const uncachedInputTokens = totalInputTokens - cachedReadTokens
  const totalRequests = requestsPerDay * days
  if (!Number.isSafeInteger(totalRequests)) {
    return { ...base, error: '总调用次数超出安全计算范围' }
  }

  const override = input.override
  const isLocalAssumption = Boolean(
    override &&
      (override.inputRate !== undefined ||
        override.cacheReadRate !== undefined ||
        override.outputRate !== undefined)
  )

  const inputRate = parseNonNegativeRate(
    override?.inputRate !== undefined ? override.inputRate : tier.inputRate
  )
  const cacheReadRate = parseNonNegativeRate(
    override?.cacheReadRate !== undefined ? override.cacheReadRate : tier.cacheReadRate
  )
  const outputRate = parseNonNegativeRate(
    override?.outputRate !== undefined ? override.outputRate : tier.outputRate
  )

  const missingRates: BillResult['missingRates'] = []
  const warnings: string[] = []
  if (uncachedInputTokens > 0 && inputRate === null) missingRates.push('inputRate')
  if (cachedReadTokens > 0 && cacheReadRate === null) missingRates.push('cacheReadRate')
  if (outputTokens > 0 && outputRate === null) missingRates.push('outputRate')

  if (!record.verified && !isLocalAssumption) {
    warnings.push('该模型单价尚未经过官方核实')
  }
  if (isLocalAssumption) {
    warnings.push('当前使用本机假设单价，不会写回公开价表')
  }
  if (missingRates.length > 0 && totalRequests > 0) {
    warnings.push('存在未知单价项，仅展示已知小计，不作为完整账单')
  }
  if (tier.minInputTokens > 0) {
    warnings.push(`单次总输入命中「${tier.label}」计费档位`)
  }

  // Keep one common decimal scale until both per-call and period costs have been computed.
  const rates = [inputRate, cacheReadRate, outputRate].map((rate) => {
    if (rate === null) return null
    const [digits, exponent] = rate.toExponential().split('e')
    return {
      units: BigInt(digits.replace('.', '')),
      scale: digits.replace('.', '').length - 1 - Number(exponent)
    }
  })
  const scale = Math.max(0, ...rates.map((rate) => rate?.scale ?? 0))
  const amounts = [uncachedInputTokens, cachedReadTokens, outputTokens].map((tokens, index) => {
    if (!tokens) return 0n
    const rate = rates[index]
    return rate ? BigInt(tokens) * rate.units * 10n ** BigInt(scale - rate.scale) : null
  })
  function charges(requests: number) {
    const dollars = (value: bigint) => Number(`${value * BigInt(requests)}e-${scale + 6}`)
    const [uncachedInput, cacheRead, output] = amounts.map((amount) =>
      amount === null ? (requests === 0 ? 0 : null) : dollars(amount)
    )
    const knownSubtotal = dollars(amounts.reduce<bigint>((sum, value) => sum + (value ?? 0n), 0n))
    return {
      uncachedInput,
      cacheRead,
      output,
      knownSubtotal,
      total: requests === 0 || missingRates.length === 0 ? knownSubtotal : null
    }
  }
  const perRequest = charges(1)
  const monthly = charges(totalRequests)
  if (!Number.isFinite(perRequest.knownSubtotal) || !Number.isFinite(monthly.knownSubtotal)) {
    return { ...base, error: '金额超出计算范围' }
  }

  return {
    valid: true,
    tierLabel: tier.label,
    pricingVersion: record.pricingVersion,
    verified: record.verified && !isLocalAssumption,
    isLocalAssumption,
    uncachedInputTokens,
    cachedReadTokens,
    outputTokens,
    totalRequests,
    perRequest,
    monthly,
    missingRates,
    warnings
  }
}

export function buildNumericShareParams(config: {
  models: string[]
  inputMode: 'text' | 'manual'
  counts?: Record<string, number | undefined>
  overrides?: Record<string, RateOverride>
  manualInput: number
  cacheTokens: number
  outputTokens: number
  requestsPerDay: number
  days: number
  currency: 'USD' | 'CNY'
  fxRate: number
}): URLSearchParams {
  // Intentionally excludes prompt text so shared URLs never leak user content.
  const params = new URLSearchParams()
  params.set('v', PRICING_CATALOG_VERSION)
  params.set('m', config.models.join(','))
  if (config.inputMode === 'manual') params.set('i', String(config.manualInput))
  config.models.forEach((id, index) => {
    const count = config.counts?.[id]
    if (config.inputMode === 'text' && count !== undefined) params.set(`q${index}`, String(count))
    for (const field of rateFields) {
      const value = config.overrides?.[id]?.[field]
      if (value !== undefined)
        params.set(`r${index}${field}`, parseNonNegativeRate(value)?.toString() ?? '')
    }
  })
  params.set('c', String(config.cacheTokens))
  params.set('o', String(config.outputTokens))
  params.set('n', String(config.requestsPerDay))
  params.set('d', String(config.days))
  params.set('cur', config.currency)
  if (config.currency === 'CNY') params.set('fx', String(config.fxRate))
  return params
}

const rateFields = ['inputRate', 'cacheReadRate', 'outputRate'] as const

export function readNumericSnapshot(params: URLSearchParams, models: string[]) {
  const counts: Record<string, number> = {}
  const overrides: Record<string, RateOverride> = {}
  function count(key: string) {
    const raw = params.get(key)
    return raw && /^\d+$/.test(raw) && isNonNegativeSafeInt(Number(raw)) ? Number(raw) : undefined
  }
  models.forEach((id, index) => {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._:/-]*$/.test(id) || Object.hasOwn(Object.prototype, id)) return
    const tokens = count(`q${index}`)
    if (tokens !== undefined) counts[id] = tokens
    for (const field of rateFields) {
      const value = params.get(`r${index}${field}`)
      if (value === null) continue
      if (value === '' || parseNonNegativeRate(value) !== null) {
        overrides[id] = { ...overrides[id], [field]: value || null }
      }
    }
  })
  return { manual: count('i'), counts, overrides }
}
