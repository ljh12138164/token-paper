import fallback from './catalog.json'

export type ModelProvider = 'gpt' | 'deepseek' | 'qwen' | 'glm' | 'kimi' | 'gemini' | 'claude'
export type LocalTokenizer =
  | 'o200k_base'
  | 'deepseek-v3'
  | 'deepseek-r1'
  | 'deepseek-v4'
  | `hf:${string}@${string}`
  | `hf-full:${string}@${string}`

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
  encodingVerified?: boolean
}

export type ExtraCatalogModel = {
  id: string
  provider: 'qwen' | 'glm' | 'kimi'
  label: string
  repository: string
  revision: string
  contextWindow: number
  maxOutput?: number
  maxInput?: number
}

export type ClaudeCatalogModel = {
  id: string
  label: string
  contextWindow: number
  maxOutput?: number
  maxInput?: number
}

export type LivePriceTier = {
  maxInput: number | null
  label: string
  input: number
  cache?: number | null
  output: number
}

export type LivePriceEntry = {
  tiers: LivePriceTier[]
  cacheWriteMult?: number
  sourceUrl?: string
}

const defaultOpenModels: ExtraCatalogModel[] = [
  {
    id: 'qwen-3.5',
    provider: 'qwen',
    label: 'Qwen 3.5 (397B)',
    repository: 'Qwen/Qwen3.5-397B-A17B',
    revision: '8472618112abcbd45acbcdc58436aff4233c23f7',
    contextWindow: 262_144,
    maxOutput: 65_536
  },
  {
    id: 'glm-5',
    provider: 'glm',
    label: 'GLM 5',
    repository: 'zai-org/GLM-5',
    revision: 'c183ef8c61faee82855eca1ed9bb3a9a7ce3b0b2',
    contextWindow: 200_000,
    maxOutput: 65_536
  },
  {
    id: 'kimi-k3',
    provider: 'kimi',
    label: 'Kimi K3',
    repository: 'Xenova/Kimi-K3-tokenizer',
    revision: '4537b5bc42f0bd74b4409517ca647e8d723f4d0f',
    contextWindow: 256_000,
    maxOutput: 65_536
  }
]

const openProviderLabels: Record<'qwen' | 'glm' | 'kimi', string> = {
  qwen: 'Qwen / 通义千问',
  glm: 'Zhipu / GLM',
  kimi: 'Moonshot / Kimi'
}

const claudeModels: ModelDefinition[] = [
  {
    id: 'claude-opus-5-6',
    label: 'Claude Opus 5.6',
    provider: 'claude',
    providerLabel: 'Anthropic',
    contextWindow: 200_000,
    maxOutput: 64_000,
    tokenizerLabel: 'Anthropic count_tokens（需服务端 Key）',
    mode: 'official-api'
  },
  {
    id: 'claude-sonnet-5-6',
    label: 'Claude Sonnet 5.6',
    provider: 'claude',
    providerLabel: 'Anthropic',
    contextWindow: 200_000,
    maxOutput: 64_000,
    tokenizerLabel: 'Anthropic count_tokens（需服务端 Key）',
    mode: 'official-api'
  },
  {
    id: 'claude-haiku-5-5',
    label: 'Claude Haiku 5.5',
    provider: 'claude',
    providerLabel: 'Anthropic',
    contextWindow: 200_000,
    maxOutput: 64_000,
    tokenizerLabel: 'Anthropic count_tokens（需服务端 Key）',
    mode: 'official-api'
  },
  {
    id: 'claude-opus-4-6',
    label: 'Claude Opus 4.6 · 历史',
    provider: 'claude',
    providerLabel: 'Anthropic',
    contextWindow: 200_000,
    maxOutput: 32_000,
    tokenizerLabel: 'Anthropic count_tokens（需服务端 Key）',
    mode: 'official-api'
  },
  {
    id: 'claude-sonnet-4-6',
    label: 'Claude Sonnet 4.6 · 历史',
    provider: 'claude',
    providerLabel: 'Anthropic',
    contextWindow: 200_000,
    maxOutput: 32_000,
    tokenizerLabel: 'Anthropic count_tokens（需服务端 Key）',
    mode: 'official-api'
  }
]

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
export const modelGroups = ['gpt', 'deepseek', 'qwen', 'glm', 'kimi', 'gemini', 'claude'] as const
export const defaultModel = 'gpt-6.2-sol'

export type Catalog = Omit<typeof fallback, 'gpt'> & {
  gpt: Array<(typeof fallback.gpt)[number] & { encodingVerified?: boolean }>
  extra?: ExtraCatalogModel[]
  claude?: ClaudeCatalogModel[]
  pricing?: Record<string, LivePriceEntry>
}

export function makeModels(c: Catalog): ModelDefinition[] {
  const openRows = (c.extra?.length ? c.extra : defaultOpenModels).map(
    (m): ModelDefinition => ({
      id: m.id,
      label: m.label,
      provider: m.provider,
      providerLabel: openProviderLabels[m.provider],
      contextWindow: m.contextWindow,
      maxOutput: m.maxOutput,
      maxInput: m.maxInput,
      mode: 'local',
      tokenizer: `hf-full:${m.repository}@${m.revision}`,
      tokenizerLabel: `${m.repository} · 本地词表`
    })
  )

  const dynamicClaudeRows: ModelDefinition[] = c.claude?.length
    ? [
        ...c.claude.map(
          (m): ModelDefinition => ({
            id: m.id,
            label: m.label,
            provider: 'claude',
            providerLabel: 'Anthropic',
            contextWindow: m.contextWindow,
            maxOutput: m.maxOutput,
            maxInput: m.maxInput,
            tokenizerLabel: 'Anthropic count_tokens（需服务端 Key）',
            mode: 'official-api'
          })
        ),
        ...claudeModels.filter((hist) => !c.claude?.some((live) => live.id === hist.id))
      ]
    : claudeModels

  return [
    ...c.gpt.map(
      (m): ModelDefinition => ({
        ...m,
        provider: 'gpt',
        providerLabel: 'OpenAI',
        mode: 'local',
        tokenizer: 'o200k_base',
        encodingVerified: m.encodingVerified ?? true,
        tokenizerLabel:
          m.encodingVerified === false ? 'o200k_base · 未核验估算' : 'o200k_base · 官方映射已核验',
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
    ...openRows,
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
    ...dynamicClaudeRows,
    ...historical.map((m) => ({ ...m, label: m.label + ' · 历史' }))
  ]
}

export const initialModels = makeModels(fallback)
export const fallbackUpdated = fallback.updated

export const providerLinks: Record<ModelProvider, { href: string; label: string }> = {
  gpt: { href: 'https://developers.openai.com/api/docs/tokenizer', label: 'OpenAI 官方 Tokenizer' },
  deepseek: { href: 'https://huggingface.co/deepseek-ai', label: 'DeepSeek 官方模型仓库' },
  qwen: { href: 'https://huggingface.co/Qwen/Qwen3.5-397B-A17B', label: 'Qwen 官方词表仓库' },
  glm: { href: 'https://huggingface.co/zai-org/GLM-5', label: 'GLM 官方词表仓库' },
  kimi: { href: 'https://huggingface.co/Xenova/Kimi-K3-tokenizer', label: 'Kimi K3 分词仓库' },
  gemini: {
    href: 'https://ai.google.dev/gemini-api/docs/tokens?hl=zh-cn#count-tokens',
    label: 'Gemini countTokens 文档'
  },
  claude: {
    href: 'https://platform.claude.com/docs/en/build-with-claude/token-counting',
    label: 'Claude count_tokens 文档'
  }
}
