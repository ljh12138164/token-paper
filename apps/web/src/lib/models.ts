'use client'

import { useEffect, useState } from 'react'
import {
  type Catalog,
  defaultModel,
  fallbackUpdated,
  initialModels,
  type LivePriceEntry,
  type LocalTokenizer,
  type ModelDefinition,
  type ModelId,
  type ModelProvider,
  makeModels,
  modelGroups,
  providerLinks
} from './models-data'
import { PRICING_CATALOG_VERSION } from './pricing'

export {
  defaultModel,
  initialModels,
  type LocalTokenizer,
  type ModelDefinition,
  type ModelId,
  type ModelProvider,
  modelGroups,
  providerLinks
}

export function useCatalog(id: string) {
  const [state, set] = useState<{
    models: ModelDefinition[]
    updated: string
    pricing?: Record<string, LivePriceEntry>
    pricingVersion: string
  }>({
    models: initialModels,
    updated: fallbackUpdated,
    pricingVersion: PRICING_CATALOG_VERSION
  })
  useEffect(() => {
    const abort = new AbortController()
    fetch('/api/models', { signal: abort.signal })
      .then((r) => r.json())
      .then((c: Catalog) => {
        if (
          !c.updated ||
          !c.deepseek.every(
            (m) =>
              /^DeepSeek-V[0-9.]+-(Flash|Pro)(-\d+)?$/.test(m.repository) &&
              /^[a-f0-9]{40}$/.test(m.revision)
          )
        )
          return
        const models = makeModels(c)
        if (!models.some((m) => m.id === id)) {
          const previous = initialModels.find((m) => m.id === id)
          if (!previous) return
          models.push({ ...previous, label: previous.label + ' · 历史' })
        }
        const hasLivePricing = Boolean(c.pricing && Object.keys(c.pricing).length > 0)
        const pricingVersion =
          hasLivePricing && c.updated.length >= 10
            ? `live-${c.updated.slice(0, 10)}`
            : PRICING_CATALOG_VERSION
        set({ models, updated: c.updated, pricing: c.pricing, pricingVersion })
      })
      .catch(() => {})
    return () => abort.abort()
  }, [id])
  const model = state.models.find((m) => m.id === id)
  if (!model) throw Error('模型不可用，请重新选择')
  return { ...state, model }
}
