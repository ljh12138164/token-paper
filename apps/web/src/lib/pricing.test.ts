import { describe, expect, it } from 'vitest'
import {
  buildNumericShareParams,
  calculateApiBill,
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
    const unknown = VERSIONED_PRICE_TABLE['qwen-3.5']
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
    const unknown = VERSIONED_PRICE_TABLE['qwen-3.5']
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
