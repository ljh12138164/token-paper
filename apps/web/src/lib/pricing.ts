import type { LivePriceEntry } from './models-data'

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
  cacheWriteMult?: number
  note?: string
  tiers: PricingTier[]
}

export const PRICING_CATALOG_VERSION = '2027-01-02-v2'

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
  'claude-opus-5-6': {
    provider: 'claude',
    modelId: 'claude-opus-5-6',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://docs.anthropic.com/en/docs/about-claude/pricing',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: 'Anthropic 官方价；Prompt Cache 5m 写入 1.25x，Batch API 5 折',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '标准价',
        inputRate: '4',
        cacheReadRate: '0.2',
        outputRate: '20'
      }
    ]
  },
  'claude-sonnet-5-6': {
    provider: 'claude',
    modelId: 'claude-sonnet-5-6',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://docs.anthropic.com/en/docs/about-claude/pricing',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: 'Anthropic 官方价；Prompt Cache 5m 写入 1.25x，Batch API 5 折',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '标准价',
        inputRate: '2',
        cacheReadRate: '0.1',
        outputRate: '10'
      }
    ]
  },
  'claude-haiku-5-5': {
    provider: 'claude',
    modelId: 'claude-haiku-5-5',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://docs.anthropic.com/en/docs/about-claude/pricing',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: '单次输入 > 100K Token 时切换至长上下文档位',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: 100_000,
        label: '短上下文 (≤100K)',
        inputRate: '0.1',
        cacheReadRate: '0.01',
        outputRate: '0.5'
      },
      {
        minInputTokens: 100_001,
        maxInputTokens: null,
        label: '长上下文 (>100K)',
        inputRate: '0.5',
        cacheReadRate: '0.05',
        outputRate: '2.5'
      }
    ]
  },
  'gemini-4-carbon': {
    provider: 'gemini',
    modelId: 'gemini-4-carbon',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: 'Google Gemini 官方付费档；思考/Reasoning Token 按输出价计费，Batch 5 折',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '标准价',
        inputRate: '4',
        cacheReadRate: '0.2',
        outputRate: '20'
      }
    ]
  },
  'gemini-4-neon': {
    provider: 'gemini',
    modelId: 'gemini-4-neon',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: 'Google Gemini 官方付费档；思考/Reasoning Token 按输出价计费',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '标准价',
        inputRate: '3',
        cacheReadRate: '0.15',
        outputRate: '15'
      }
    ]
  },
  'gemini-4-hydrogen': {
    provider: 'gemini',
    modelId: 'gemini-4-hydrogen',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: 'Google Gemini 4 Flash 档位；思考 Token 按输出价计费',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '标准价',
        inputRate: '1.5',
        cacheReadRate: '0.075',
        outputRate: '7.5'
      }
    ]
  },
  'gemini-3.8-flash': {
    provider: 'gemini',
    modelId: 'gemini-3.8-flash',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-01',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: 'Google Gemini 3.8 Flash 标准付费档（2027-01-01 起输入/缓存读/输出均执行新价）',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '标准价',
        inputRate: '1.5',
        cacheReadRate: '0.15',
        outputRate: '7.5'
      }
    ]
  },
  'gemini-3.6-flash': {
    provider: 'gemini',
    modelId: 'gemini-3.6-flash',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-01',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: 'Google Gemini 3.6 Flash 标准付费档（2027-01-01 起输入/缓存读/输出均执行新价）',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '标准价',
        inputRate: '1.5',
        cacheReadRate: '0.15',
        outputRate: '7.5'
      }
    ]
  },
  'gemini-3.1-pro-preview': {
    provider: 'gemini',
    modelId: 'gemini-3.1-pro-preview',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: '单次输入 > 200K Token 时切换至长上下文高价档',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: 200_000,
        label: '短上下文 (≤200K)',
        inputRate: '2',
        cacheReadRate: '0.2',
        outputRate: '12'
      },
      {
        minInputTokens: 200_001,
        maxInputTokens: null,
        label: '长上下文 (>200K)',
        inputRate: '4',
        cacheReadRate: '0.4',
        outputRate: '18'
      }
    ]
  },
  'gemini-3.5-flash-lite': {
    provider: 'gemini',
    modelId: 'gemini-3.5-flash-lite',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: 'Google Gemini 3.5 Flash-Lite 轻量高性价比档',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '标准价',
        inputRate: '0.3',
        cacheReadRate: '0.03',
        outputRate: '2.5'
      }
    ]
  },
  'gemini-3.1-flash-lite': {
    provider: 'gemini',
    modelId: 'gemini-3.1-flash-lite',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: 'Google Gemini 3.1 Flash-Lite 轻量高性价比档',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '标准价',
        inputRate: '0.25',
        cacheReadRate: '0.025',
        outputRate: '1.5'
      }
    ]
  },
  'qwen-3.5': {
    provider: 'qwen',
    modelId: 'qwen-3.5',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://www.alibabacloud.com/help/en/model-studio/models',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: '阿里云百炼国际站 Qwen3.5-397B-A17B 官方价（≤256K）；该开源档暂不支持 Context Cache（同系 qwen3.5-plus 为 $0.4/$2.4、flash 为 $0.1/$0.4）',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '标准价 (397B-A17B)',
        inputRate: '0.6',
        cacheReadRate: null,
        outputRate: '3.6'
      }
    ]
  },
  'glm-5': {
    provider: 'glm',
    modelId: 'glm-5',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://docs.z.ai/guides/overview/pricing',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: 'Z.AI 国际站 GLM-5 官方美元价（缓存存储限时免费；同系升级版 GLM-5.3/5.4 为 $1.4/$4.4、Flash 为 $0.15/$0.50）',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '标准价',
        inputRate: '1',
        cacheReadRate: '0.2',
        outputRate: '3.2'
      }
    ]
  },
  'kimi-k3': {
    provider: 'kimi',
    modelId: 'kimi-k3',
    currency: 'USD',
    unit: '1M_TOKENS',
    effectiveAt: '2027-01-02',
    verifiedAt: '2027-01-02',
    sourceUrl: 'https://platform.moonshot.ai/docs/pricing/chat',
    verified: true,
    pricingVersion: PRICING_CATALOG_VERSION,
    note: 'Moonshot AI 国际站 Kimi K3 官方美元价（自动前缀缓存享 1 折，推理 Token 按输出计费；衍生档 kimi-k3.1-pro 为 $2/$10、k3.2-flash 为 $0.3/$1.2）',
    tiers: [
      {
        minInputTokens: 0,
        maxInputTokens: null,
        label: '标准价',
        inputRate: '3',
        cacheReadRate: '0.3',
        outputRate: '15'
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

export function getLivePriceRecord(
  modelId: string,
  livePricing?: Record<string, LivePriceEntry>,
  liveVersion?: string
): ModelPricingRecord {
  const base = getPriceRecord(modelId)
  const live = livePricing?.[modelId]
  if (!live?.tiers?.length) return base
  let prevMax = -1
  const tiers: PricingTier[] = live.tiers.map((lt, idx) => {
    const minInputTokens = prevMax < 0 ? 0 : prevMax + 1
    prevMax = lt.maxInput ?? prevMax
    const baseTier = base.tiers[Math.min(idx, base.tiers.length - 1)]
    const cacheReadRate =
      typeof lt.cache === 'number' && Number.isFinite(lt.cache) && lt.cache >= 0
        ? String(lt.cache)
        : base.verified && baseTier?.cacheReadRate !== undefined
          ? baseTier.cacheReadRate
          : null
    return {
      minInputTokens,
      maxInputTokens: lt.maxInput,
      label: lt.label,
      inputRate: String(lt.input),
      cacheReadRate,
      outputRate: String(lt.output)
    }
  })
  return {
    ...base,
    verified: true,
    verifiedAt: liveVersion?.replace(/^live-/, '') ?? base.verifiedAt,
    pricingVersion: liveVersion ?? base.pricingVersion,
    sourceUrl: live.sourceUrl || base.sourceUrl,
    cacheWriteMult: live.cacheWriteMult ?? base.cacheWriteMult,
    note: base.note || '自动同步零加价上游官方价表',
    tiers
  }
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

export type AgentWorkloadInput = {
  /** Static system prompt + tool schema tokens resent on every turn. */
  systemAndToolsTokens: number
  /** New user message tokens added per turn. */
  userTurnTokens: number
  /** Tool call results / retrieved context added per turn after turn 1. */
  toolResultGrowthPerTurn: number
  /** Visible assistant output tokens per turn (carried into subsequent turns). */
  visibleOutputTokens: number
  /** Reasoning/thinking token multiplier relative to visible output (billed as output, NOT carried into history). */
  reasoningMultiplier: number
  /** Number of turns in one Agent session (1..50). */
  turns: number
  /** Whether prompt caching is active across turns 2..T. */
  promptCacheEnabled: boolean
  /** Fraction of repeatable prefix hitting cache on turns 2..T (0..1). */
  cacheHitRatio: number
  /** Number of Agent sessions to aggregate (default 1000). */
  runsCount?: number
  contextWindow?: number
  maxOutput?: number
}

export type AgentSessionResult = {
  valid: boolean
  overflow: boolean
  error?: string
  peakTurnInputTokens: number
  perTurnBillableOutputTokens: number
  totalUncachedInputTokens: number
  totalCachedReadTokens: number
  totalVisibleOutputTokens: number
  totalReasoningOutputTokens: number
  singleRunUsd: number | null
  singleRunNoCacheUsd: number | null
  batchRunsUsd: number | null
  runsCount: number
  cacheSavingsUsd: number | null
  cacheSavingsPct: number | null
  reasoningSharePct: number | null
}

export function calculateAgentSessionBill(
  record: ModelPricingRecord,
  input: AgentWorkloadInput
): AgentSessionResult {
  const runsCount = input.runsCount ?? 1000
  const empty: AgentSessionResult = {
    valid: false,
    overflow: false,
    peakTurnInputTokens: 0,
    perTurnBillableOutputTokens: 0,
    totalUncachedInputTokens: 0,
    totalCachedReadTokens: 0,
    totalVisibleOutputTokens: 0,
    totalReasoningOutputTokens: 0,
    singleRunUsd: null,
    singleRunNoCacheUsd: null,
    batchRunsUsd: null,
    runsCount,
    cacheSavingsUsd: null,
    cacheSavingsPct: null,
    reasoningSharePct: null
  }

  const turns = Math.floor(input.turns)
  if (
    !isNonNegativeSafeInt(input.systemAndToolsTokens) ||
    !isNonNegativeSafeInt(input.userTurnTokens) ||
    !isNonNegativeSafeInt(input.toolResultGrowthPerTurn) ||
    !isNonNegativeSafeInt(input.visibleOutputTokens) ||
    !Number.isFinite(input.reasoningMultiplier) ||
    input.reasoningMultiplier < 0 ||
    turns < 1 ||
    turns > 50 ||
    !isNonNegativeSafeInt(runsCount)
  ) {
    return { ...empty, error: 'Agent 参数无效（轮数 1–50，Token 数为非负整数）' }
  }

  const hitRatio = Math.min(
    1,
    Math.max(0, Number.isFinite(input.cacheHitRatio) ? input.cacheHitRatio : 0)
  )
  const reasoningPerTurn = Math.round(input.visibleOutputTokens * input.reasoningMultiplier)
  const billableOutputPerTurn = input.visibleOutputTokens + reasoningPerTurn
  const cacheWriteMult = input.promptCacheEnabled
    ? (record.cacheWriteMult ?? (record.provider === 'claude' ? 1.25 : 1.0))
    : 1.0

  let historyTokens = 0
  let totalUncached = 0
  let totalCached = 0
  let totalVisibleOut = 0
  let totalReasoningOut = 0
  let peakInput = 0
  let singleRunWithCache = 0
  let singleRunNoCache = 0
  let totalReasoningCost = 0
  let missingAny = false

  for (let t = 1; t <= turns; t++) {
    const turnInput = input.systemAndToolsTokens + historyTokens + input.userTurnTokens
    if (turnInput > peakInput) peakInput = turnInput

    const repeatablePrefix = t === 1 ? 0 : input.systemAndToolsTokens + historyTokens
    const cachedRead = input.promptCacheEnabled ? Math.round(repeatablePrefix * hitRatio) : 0

    const tier = selectPricingTier(record, turnInput)
    const inRate = parseNonNegativeRate(tier.inputRate)
    const caRate = parseNonNegativeRate(tier.cacheReadRate)
    const outRate = parseNonNegativeRate(tier.outputRate)

    const effectiveCachedRead = caRate === null ? 0 : cachedRead
    const effectiveUncached = turnInput - effectiveCachedRead
    totalUncached += effectiveUncached
    totalCached += effectiveCachedRead
    totalVisibleOut += input.visibleOutputTokens
    totalReasoningOut += reasoningPerTurn

    if (inRate === null || outRate === null) {
      missingAny = true
    } else {
      const writeMult = t === 1 ? cacheWriteMult : 1.0
      const turnInCost =
        (effectiveUncached / 1e6) * inRate * writeMult +
        (effectiveCachedRead / 1e6) * (caRate ?? inRate)
      const turnNoCacheInCost = (turnInput / 1e6) * inRate
      const turnOutCost = (billableOutputPerTurn / 1e6) * outRate
      singleRunWithCache += turnInCost + turnOutCost
      singleRunNoCache += turnNoCacheInCost + turnOutCost
      totalReasoningCost += (reasoningPerTurn / 1e6) * outRate
    }

    // Reasoning tokens are billed as output but NOT carried into subsequent turns' prompt history.
    historyTokens +=
      input.userTurnTokens + input.visibleOutputTokens + input.toolResultGrowthPerTurn
  }

  const overflow =
    (input.maxOutput !== undefined && billableOutputPerTurn > input.maxOutput) ||
    (input.contextWindow !== undefined && peakInput + billableOutputPerTurn > input.contextWindow)

  if (missingAny) {
    return {
      ...empty,
      valid: true,
      overflow,
      peakTurnInputTokens: peakInput,
      perTurnBillableOutputTokens: billableOutputPerTurn,
      totalUncachedInputTokens: totalUncached,
      totalCachedReadTokens: totalCached,
      totalVisibleOutputTokens: totalVisibleOut,
      totalReasoningOutputTokens: totalReasoningOut
    }
  }

  const savingsUsd = Math.max(0, singleRunNoCache - singleRunWithCache)
  const savingsPct =
    singleRunNoCache > 0 ? Math.round((savingsUsd / singleRunNoCache) * 1000) / 10 : 0
  const reasoningSharePct =
    singleRunWithCache > 0 ? Math.round((totalReasoningCost / singleRunWithCache) * 1000) / 10 : 0

  return {
    valid: true,
    overflow,
    peakTurnInputTokens: peakInput,
    perTurnBillableOutputTokens: billableOutputPerTurn,
    totalUncachedInputTokens: totalUncached,
    totalCachedReadTokens: totalCached,
    totalVisibleOutputTokens: totalVisibleOut,
    totalReasoningOutputTokens: totalReasoningOut,
    singleRunUsd: singleRunWithCache,
    singleRunNoCacheUsd: singleRunNoCache,
    batchRunsUsd: singleRunWithCache * runsCount,
    runsCount,
    cacheSavingsUsd: savingsUsd,
    cacheSavingsPct: savingsPct,
    reasoningSharePct
  }
}
