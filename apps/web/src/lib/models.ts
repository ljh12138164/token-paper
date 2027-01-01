import { useEffect, useState } from 'react'
import fallback from './catalog.json'
export type ModelProvider = 'gpt' | 'deepseek' | 'gemini'
export type LocalTokenizer =
  | 'o200k_base'
  | 'deepseek-v3'
  | 'deepseek-r1'
  | 'deepseek-v4'
  | `hf:${string}@${string}`

export type ModelDefinition = {
  id: string
  label: string
  provider: ModelProvider
  providerLabel: string
  contextWindow: number
  maxOutput?: number
  maxInput?: number
  tokenizer?: LocalTokenizer
  tokenizerLabel: string
  mode: 'local' | 'official-api'
  status?: 'preview'
}

const historical: ModelDefinition[] = [
  {
    id: 'gpt-5.6',
    label: 'GPT-5.6 (Sol)',
    provider: 'gpt',
    providerLabel: 'OpenAI',
    contextWindow: 1_050_000,
    maxOutput: 128_000,
    tokenizer: 'o200k_base',
    tokenizerLabel: 'o200k_base',
    mode: 'local'
  },
  {
    id: 'gpt-5.6-terra',
    label: 'GPT-5.6 Terra',
    provider: 'gpt',
    providerLabel: 'OpenAI',
    contextWindow: 1_050_000,
    maxOutput: 128_000,
    tokenizer: 'o200k_base',
    tokenizerLabel: 'o200k_base',
    mode: 'local'
  },
  {
    id: 'gpt-5.6-luna',
    label: 'GPT-5.6 Luna',
    provider: 'gpt',
    providerLabel: 'OpenAI',
    contextWindow: 1_050_000,
    maxOutput: 128_000,
    tokenizer: 'o200k_base',
    tokenizerLabel: 'o200k_base',
    mode: 'local'
  },
  {
    id: 'gpt-5.5',
    label: 'GPT-5.5',
    provider: 'gpt',
    providerLabel: 'OpenAI',
    contextWindow: 1_050_000,
    maxOutput: 128_000,
    tokenizer: 'o200k_base',
    tokenizerLabel: 'o200k_base',
    mode: 'local'
  },
  {
    id: 'gpt-5.5-pro',
    label: 'GPT-5.5 Pro',
    provider: 'gpt',
    providerLabel: 'OpenAI',
    contextWindow: 1_050_000,
    maxOutput: 128_000,
    tokenizer: 'o200k_base',
    tokenizerLabel: 'o200k_base',
    mode: 'local'
  },
  {
    id: 'gpt-4.1',
    label: 'GPT-4.1',
    provider: 'gpt',
    providerLabel: 'OpenAI',
    contextWindow: 1_047_576,
    maxOutput: 32_768,
    tokenizer: 'o200k_base',
    tokenizerLabel: 'o200k_base',
    mode: 'local'
  },
  {
    id: 'gpt-4o',
    label: 'GPT-4o',
    provider: 'gpt',
    providerLabel: 'OpenAI',
    contextWindow: 128_000,
    maxOutput: 16_384,
    tokenizer: 'o200k_base',
    tokenizerLabel: 'o200k_base',
    mode: 'local'
  },
  {
    id: 'deepseek-v4-flash',
    label: 'DeepSeek V4 Flash',
    provider: 'deepseek',
    providerLabel: 'DeepSeek',
    contextWindow: 1_000_000,
    tokenizer: 'deepseek-v4',
    tokenizerLabel: 'DeepSeek V4 tokenizer',
    mode: 'local'
  },
  {
    id: 'deepseek-r1',
    label: 'DeepSeek R1',
    provider: 'deepseek',
    providerLabel: 'DeepSeek',
    contextWindow: 128_000,
    tokenizer: 'deepseek-r1',
    tokenizerLabel: 'DeepSeek R1 tokenizer',
    mode: 'local'
  },
  {
    id: 'deepseek-v3',
    label: 'DeepSeek V3',
    provider: 'deepseek',
    providerLabel: 'DeepSeek',
    contextWindow: 128_000,
    tokenizer: 'deepseek-v3',
    tokenizerLabel: 'DeepSeek V3 / R1 tokenizer',
    mode: 'local'
  }
]
export type ModelId = string
export const modelGroups = ['gpt', 'deepseek', 'gemini'] as const
export const defaultModel = 'gpt-6.2-sol'
type Catalog = typeof fallback
function makeModels(c: Catalog): ModelDefinition[] {
  return [
    ...c.gpt.map(
      (m): ModelDefinition => ({
        ...m,
        provider: 'gpt',
        providerLabel: 'OpenAI',
        mode: 'local',
        tokenizer: 'o200k_base',
        tokenizerLabel: 'o200k_base · 纯文本估算',
        label: m.id.replace('gpt', 'GPT').replace(/-([a-z])/g, (_, a) => ' ' + a.toUpperCase())
      })
    ),
    ...c.deepseek.map(
      (m): ModelDefinition => ({
        ...m,
        provider: 'deepseek',
        providerLabel: 'DeepSeek',
        mode: 'local',
        tokenizer: `hf:${m.repository}@${m.revision}`,
        tokenizerLabel: m.repository,
        label: m.repository.replaceAll('-', ' ')
      })
    ),
    ...c.gemini.map(
      (m): ModelDefinition => ({
        ...m,
        provider: 'gemini',
        providerLabel: 'Google',
        mode: 'official-api',
        tokenizerLabel: 'Google countTokens',
        label: m.id.replace('gemini', 'Gemini').replaceAll('-', ' ')
      })
    ),
    ...historical.map((m) => ({ ...m, label: m.label + ' · 历史' }))
  ]
}
const initial = makeModels(fallback)
export function useCatalog(id: string) {
  const [state, set] = useState({ models: initial, updated: fallback.updated })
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
          const previous = initial.find((m) => m.id === id)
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

export const providerLinks: Record<ModelProvider, { href: string; label: string }> = {
  gpt: { href: 'https://platform.openai.com/tokenizer', label: 'OpenAI 官方 Tokenizer' },
  deepseek: { href: 'https://huggingface.co/deepseek-ai', label: 'DeepSeek 官方模型仓库' },
  gemini: {
    href: 'https://ai.google.dev/gemini-api/docs/tokens?hl=zh-cn#count-tokens',
    label: 'Gemini countTokens 文档'
  }
}
