'use client'

import { useEffect, useState } from 'react'
import {
  type Catalog,
  defaultModel,
  fallbackUpdated,
  initialModels,
  type LocalTokenizer,
  makeModels,
  type ModelDefinition,
  type ModelId,
  type ModelProvider,
  modelGroups,
  providerLinks
} from './models-data'

export {
  defaultModel,
  initialModels,
  modelGroups,
  providerLinks,
  type LocalTokenizer,
  type ModelDefinition,
  type ModelId,
  type ModelProvider
}

export function useCatalog(id: string) {
  const [state, set] = useState({ models: initialModels, updated: fallbackUpdated })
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
        set({ models, updated: c.updated })
      })
      .catch(() => {})
    return () => abort.abort()
  }, [id])
  const model = state.models.find((m) => m.id === id)
  if (!model) throw Error('模型不可用，请重新选择')
  return { ...state, model }
}
