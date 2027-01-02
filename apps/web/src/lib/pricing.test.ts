import { describe, expect, it } from 'vitest'
import {
  buildNumericShareParams,
  calculateAgentSessionBill,
  calculateApiBill,
  getLivePriceRecord,
  getPriceRecord,
  type ModelPricingRecord,
  PRICING_CATALOG_VERSION,
  readNumericSnapshot,
  VERSIONED_PRICE_TABLE
} from './pricing'

const syntheticRecord: ModelPricingRecord = {
  provider: 'synthetic',
  modelId: 'test-model',
  currency: 'USD',
  unit: '1M_TOKENS',
  effectiveAt: '2027-01-01',
  verifiedAt: '2027-01-01',
  sourceUrl: 'https://example.com/pricing',
  verified: true,
  pricingVersion: 'test-v1',
  tiers: [
    {
      minInputTokens: 0,
      maxInputTokens: 272_000,
      label: 'short',
      inputRate: '2',
      cacheReadRate: '0.5',
      outputRate: '8'
    },
    {
      minInputTokens: 272_001,
      maxInputTokens: null,
      label: 'long',
      inputRate: '4',
      cacheReadRate: '1',
      outputRate: '12'
    }
  ]
}

describe('versioned API billing calculator', () => {
  it('matches the PRD hand-calculated example exactly ($0.022/req, $66/month)', () => {
    const bill = calculateApiBill(syntheticRecord, {
      totalInputTokens: 10_000,
      cachedReadTokens: 4_000,
      outputTokens: 1_000,
      requestsPerDay: 100,
      days: 30
    })
    expect(bill.valid).toBe(true)
    expect(bill.uncachedInputTokens).toBe(6_000)
    expect(bill.perRequest.total).toBe(0.022)
    expect(bill.monthly.total).toBe(66)
    expect(bill.missingRates).toEqual([])
  })

  it('handles full-cache, zero-usage, and tier boundary transitions', () => {
    const allCached = calculateApiBill(syntheticRecord, {
      totalInputTokens: 10_000,
      cachedReadTokens: 10_000,
      outputTokens: 0,
      requestsPerDay: 10,
      days: 1
    })
    expect(allCached.valid).toBe(true)
    expect(allCached.perRequest.total).toBe(0.005)
    expect(allCached.monthly.total).toBe(0.05)

    const zero = calculateApiBill(syntheticRecord, {
      totalInputTokens: 0,
      cachedReadTokens: 0,
      outputTokens: 0,
      requestsPerDay: 0,
      days: 30
    })
    expect(zero.valid).toBe(true)
    expect(zero.monthly.total).toBe(0)

    const atBoundary = calculateApiBill(syntheticRecord, {
      totalInputTokens: 272_000,
      cachedReadTokens: 0,
      outputTokens: 0,
      requestsPerDay: 1,
      days: 1
    })
    expect(atBoundary.tierLabel).toBe('short')
    expect(atBoundary.perRequest.total).toBe(0.544)

    const aboveBoundary = calculateApiBill(syntheticRecord, {
      totalInputTokens: 272_001,
      cachedReadTokens: 0,
      outputTokens: 0,
      requestsPerDay: 1,
      days: 1
    })
    expect(aboveBoundary.tierLabel).toBe('long')
    expect(aboveBoundary.perRequest.total).toBeCloseTo((272_001 * 4) / 1_000_000, 10)
  })

  it('never displays unknown rates as free and validates C <= I and context limit', () => {
    const unknown = getPriceRecord('unverified-custom-model')
    const bill = calculateApiBill(unknown, {
      totalInputTokens: 10_000,
      cachedReadTokens: 0,
      outputTokens: 1_000,
      requestsPerDay: 10,
      days: 30
    })
    expect(bill.valid).toBe(true)
    expect(bill.monthly.total).toBeNull()
    expect(bill.missingRates).toEqual(['inputRate', 'outputRate'])

    const badCache = calculateApiBill(syntheticRecord, {
      totalInputTokens: 1_000,
      cachedReadTokens: 1_001,
      outputTokens: 100,
      requestsPerDay: 1,
      days: 1
    })
    expect(badCache.valid).toBe(false)

    const overContext = calculateApiBill(syntheticRecord, {
      totalInputTokens: 300_000,
      cachedReadTokens: 0,
      outputTokens: 100,
      requestsPerDay: 1,
      days: 1,
      contextWindow: 200_000
    })
    expect(overContext.valid).toBe(false)
  })

  it('marks local rate overrides as assumptions without mutating the price table', () => {
    const unknown = getPriceRecord('unverified-custom-model')
    const overridden = calculateApiBill(unknown, {
      totalInputTokens: 10_000,
      cachedReadTokens: 4_000,
      outputTokens: 1_000,
      requestsPerDay: 100,
      days: 30,
      override: { inputRate: '2', cacheReadRate: '0.5', outputRate: '8' }
    })
    expect(overridden.valid).toBe(true)
    expect(overridden.isLocalAssumption).toBe(true)
    expect(overridden.monthly.total).toBe(66)
    expect(unknown.tiers[0].inputRate).toBeNull()
  })

  it('builds numeric-only share params with pricing version and no text', () => {
    const params = buildNumericShareParams({
      models: ['gpt-6.2-sol'],
      inputMode: 'manual',
      manualInput: 10_000,
      cacheTokens: 4_000,
      outputTokens: 1_000,
      requestsPerDay: 100,
      days: 30,
      currency: 'USD',
      fxRate: 7.25
    })
    expect(params.get('v')).toBe(PRICING_CATALOG_VERSION)
    expect(params.get('i')).toBe('10000')
    expect(params.get('text')).toBeNull()
  })

  it('includes verified official pricing for gpt-6.1-terra, gpt-6-luna, and deepseek v4 models', () => {
    for (const id of ['gpt-6.1-terra', 'gpt-6-luna', 'deepseek-flash', 'deepseek-v4-pro']) {
      const rec = VERSIONED_PRICE_TABLE[id]
      expect(rec.verified).toBe(true)
      expect(rec.verifiedAt).toBe('2027-01-02')
      const bill = calculateApiBill(rec, {
        totalInputTokens: 1_000_000,
        cachedReadTokens: 0,
        outputTokens: 1_000_000,
        requestsPerDay: 1,
        days: 1
      })
      expect(bill.valid).toBe(true)
      expect(bill.perRequest.total).not.toBeNull()
    }
    const dsFlash = calculateApiBill(VERSIONED_PRICE_TABLE['deepseek-flash'], {
      totalInputTokens: 1_000_000,
      cachedReadTokens: 0,
      outputTokens: 1_000_000,
      requestsPerDay: 1,
      days: 1
    })
    expect(dsFlash.perRequest.total).toBe(1.5)
  })
})

const usage = {
  totalInputTokens: 100,
  cachedReadTokens: 0,
  outputTokens: 1,
  requestsPerDay: 1,
  days: 1
}

it('checks combined context and independent output caps', () => {
  expect(calculateApiBill(syntheticRecord, { ...usage, contextWindow: 100 }).valid).toBe(false)
  expect(
    calculateApiBill(syntheticRecord, { ...usage, contextWindow: 101, maxOutput: 1 }).valid
  ).toBe(true)
  expect(calculateApiBill(syntheticRecord, { ...usage, outputTokens: 2, maxOutput: 1 }).valid).toBe(
    false
  )
})

it('preserves per-call charges at zero volume and tiny rates before aggregation', () => {
  const zero = calculateApiBill(syntheticRecord, { ...usage, days: 0 })
  expect(zero.perRequest.total).toBe(0.000208)
  expect(zero.monthly.total).toBe(0)
  const tiny = calculateApiBill(syntheticRecord, {
    ...usage,
    totalInputTokens: 1,
    outputTokens: 0,
    requestsPerDay: 1000000,
    override: { inputRate: '0.0000001' }
  })
  expect(tiny.monthly.total).toBe(0.0000001)
})

it('round-trips zero manual input, per-model counts and custom prices without prompt text', () => {
  const config = {
    models: ['a', 'b'],
    manualInput: 0,
    cacheTokens: 0,
    outputTokens: 10,
    requestsPerDay: 2,
    days: 7,
    currency: 'USD' as const,
    fxRate: 1,
    overrides: { a: { inputRate: '0', cacheReadRate: null }, b: { outputRate: '7.25' } },
    text: 'PRIVATE',
    counts: { a: 0, b: 123 }
  }
  const manual = buildNumericShareParams({ ...config, inputMode: 'manual' })
  expect(readNumericSnapshot(manual, config.models).manual).toBe(0)
  const link = buildNumericShareParams({ ...config, inputMode: 'text' })
  expect(link.toString()).not.toContain('PRIVATE')
  const restored = readNumericSnapshot(new URLSearchParams(link.toString()), config.models)
  expect(restored.manual).toBeUndefined()
  expect(restored.counts).toEqual(config.counts)
  expect(restored.overrides).toEqual(config.overrides)
  expect(
    readNumericSnapshot(new URLSearchParams('i=-1&q0=Infinity&r0inputRate=abc'), ['a']).counts
  ).toEqual({})
})

describe('v2 verified Claude/Gemini pricing & Agent multi-turn simulator', () => {
  it('includes verified official pricing for Claude 5.x and Gemini 3.x/4.x models', () => {
    for (const id of [
      'claude-opus-5-6',
      'claude-sonnet-5-6',
      'claude-haiku-5-5',
      'gemini-4-carbon',
      'gemini-4-neon',
      'gemini-4-hydrogen',
      'gemini-3.8-flash',
      'gemini-3.6-flash',
      'gemini-3.1-pro-preview',
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'qwen-3.5',
      'glm-5',
      'kimi-k3'
    ]) {
      const rec = VERSIONED_PRICE_TABLE[id]
      expect(rec).toBeDefined()
      expect(rec.verified).toBe(true)
      expect(rec.verifiedAt).toBe('2027-01-02')
    }

    const haikuShort = calculateApiBill(VERSIONED_PRICE_TABLE['claude-haiku-5-5'], {
      totalInputTokens: 100_000,
      cachedReadTokens: 0,
      outputTokens: 1_000,
      requestsPerDay: 1,
      days: 1
    })
    const haikuLong = calculateApiBill(VERSIONED_PRICE_TABLE['claude-haiku-5-5'], {
      totalInputTokens: 100_001,
      cachedReadTokens: 0,
      outputTokens: 1_000,
      requestsPerDay: 1,
      days: 1
    })
    expect(haikuShort.tierLabel).toContain('100K')
    expect(haikuLong.tierLabel).toContain('100K')
    expect(haikuLong.perRequest.total!).toBeGreaterThan(haikuShort.perRequest.total! * 4)
  })

  it('simulates multi-turn Agent sessions with prompt cache savings and reasoning cost share', () => {
    const sim = calculateAgentSessionBill(VERSIONED_PRICE_TABLE['gpt-6.2-sol'], {
      turns: 10,
      systemAndToolsTokens: 4500,
      userTurnTokens: 800,
      toolResultGrowthPerTurn: 1800,
      visibleOutputTokens: 600,
      reasoningMultiplier: 1.5,
      promptCacheEnabled: true,
      cacheHitRatio: 0.85,
      runsCount: 1000,
      contextWindow: 1_000_000,
      maxOutput: 128_000
    })
    expect(sim.valid).toBe(true)
    expect(sim.overflow).toBe(false)
    expect(sim.singleRunUsd).not.toBeNull()
    expect(sim.singleRunNoCacheUsd).not.toBeNull()
    expect(sim.singleRunUsd!).toBeLessThan(sim.singleRunNoCacheUsd!)
    expect(sim.cacheSavingsPct!).toBeGreaterThan(20)
    expect(sim.reasoningSharePct!).toBeGreaterThan(0)
    expect(sim.batchRunsUsd).toBeCloseTo(sim.singleRunUsd! * 1000, 6)
  })

  it('flags context window overflow cleanly without returning invalid', () => {
    const sim = calculateAgentSessionBill(VERSIONED_PRICE_TABLE['gpt-6.2-sol'], {
      turns: 5,
      systemAndToolsTokens: 10_000,
      userTurnTokens: 1_000,
      toolResultGrowthPerTurn: 5_000,
      visibleOutputTokens: 1_000,
      reasoningMultiplier: 0,
      promptCacheEnabled: false,
      cacheHitRatio: 0,
      contextWindow: 20_000
    })
    expect(sim.valid).toBe(true)
    expect(sim.overflow).toBe(true)
  })

  it('computes verified Chinese flagship models including uncached Qwen 3.5 in Agent simulator', () => {
    const glm = calculateApiBill(VERSIONED_PRICE_TABLE['glm-5'], {
      totalInputTokens: 1_000_000,
      cachedReadTokens: 0,
      outputTokens: 1_000_000,
      requestsPerDay: 1,
      days: 1
    })
    expect(glm.perRequest.total).toBe(4.2)

    const kimi = calculateApiBill(VERSIONED_PRICE_TABLE['kimi-k3'], {
      totalInputTokens: 1_000_000,
      cachedReadTokens: 500_000,
      outputTokens: 1_000_000,
      requestsPerDay: 1,
      days: 1
    })
    expect(kimi.perRequest.total).toBe(16.65)

    const qwenAgent = calculateAgentSessionBill(VERSIONED_PRICE_TABLE['qwen-3.5'], {
      turns: 4,
      systemAndToolsTokens: 2000,
      userTurnTokens: 500,
      toolResultGrowthPerTurn: 500,
      visibleOutputTokens: 300,
      reasoningMultiplier: 0,
      promptCacheEnabled: true,
      cacheHitRatio: 0.8,
      runsCount: 100
    })
    expect(qwenAgent.valid).toBe(true)
    expect(qwenAgent.singleRunUsd).not.toBeNull()
    expect(qwenAgent.cacheSavingsUsd).toBe(0)
  })

  it('merges live auto-synced pricing while preserving verified cache fallback and cacheWriteMult', () => {
    const live = {
      'glm-5': {
        tiers: [{ maxInput: null, label: '标准价', input: 1.1, output: 3.5 }]
      },
      'gemini-4-neon': {
        tiers: [{ maxInput: null, label: '标准价', input: 3, cache: 0.15, output: 15 }],
        cacheWriteMult: 1.25
      }
    }
    const glm = getLivePriceRecord('glm-5', live, 'live-2027-01-12')
    expect(glm.pricingVersion).toBe('live-2027-01-12')
    expect(glm.tiers[0].inputRate).toBe('1.1')
    expect(glm.tiers[0].cacheReadRate).toBe('0.2')

    const gem = getLivePriceRecord('gemini-4-neon', live, 'live-2027-01-12')
    const simWithWrite = calculateAgentSessionBill(gem, {
      turns: 2,
      systemAndToolsTokens: 10000,
      userTurnTokens: 1000,
      toolResultGrowthPerTurn: 0,
      visibleOutputTokens: 100,
      reasoningMultiplier: 0,
      promptCacheEnabled: true,
      cacheHitRatio: 0.8
    })
    const simNoWrite = calculateAgentSessionBill(
      { ...gem, cacheWriteMult: 1.0 },
      {
        turns: 2,
        systemAndToolsTokens: 10000,
        userTurnTokens: 1000,
        toolResultGrowthPerTurn: 0,
        visibleOutputTokens: 100,
        reasoningMultiplier: 0,
        promptCacheEnabled: true,
        cacheHitRatio: 0.8
      }
    )
    expect(simWithWrite.singleRunUsd).not.toBeNull()
    expect(simNoWrite.singleRunUsd).not.toBeNull()
    expect((simWithWrite.singleRunUsd ?? 0) > (simNoWrite.singleRunUsd ?? 0)).toBe(true)
  })
})
