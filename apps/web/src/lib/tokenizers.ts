import type { LocalTokenizer } from '@/lib/models'

export type LocalTokenResult = {
  count: number
  ids: number[]
  pieces: LocalTokenPiece[]
  mode: 'local-exact'
  vocabSource?: string
}

export type LocalTokenPiece = {
  id: number
  value: string
  kind: 'text' | 'bytes' | 'vocabulary'
}

const tokenPiecePreviewLimit = 200
const vocabCacheName = 'token-paper-vocab-v1'
const utf8Decoder = new TextDecoder('utf-8', { fatal: true })
const byteLevelUnicodeToByte = createByteLevelDecoder()

const deepSeekSources = {
  'deepseek-v3': {
    repository: 'deepseek-ai/DeepSeek-V3',
    revision: 'e815299b0bcbac849fa540c768ef21845365c9eb'
  },
  'deepseek-r1': {
    repository: 'deepseek-ai/DeepSeek-R1',
    revision: '56d4cbbb4d29f4355bab4b9a39ccb717a14ad5ad'
  },
  'deepseek-v4': {
    repository: 'deepseek-ai/DeepSeek-V4-Flash',
    revision: '60d8d70770c6776ff598c94bb586a859a38244f1'
  }
} as const

type HfTokenizer = Exclude<LocalTokenizer, 'o200k_base'>

let gptTokenizerPromise: Promise<import('tiktoken/lite').Tiktoken> | undefined
const hfTokenizerPromises = new Map<
  HfTokenizer,
  Promise<{ instance: import('@huggingface/tokenizers').Tokenizer; source: string }>
>()

function getMirrorBases(): string[] {
  const bases: string[] = []
  const custom = process.env.NEXT_PUBLIC_VOCAB_MIRROR?.trim().replace(/\/$/, '')
  if (custom) bases.push(custom)
  bases.push('https://hf-mirror.com', 'https://huggingface.co')
  return bases
}

function resolveHfSpec(tokenizer: HfTokenizer): { repository: string; revision: string } {
  if (tokenizer.startsWith('hf-full:')) {
    const [repository, revision] = tokenizer.slice(8).split('@')
    return { repository, revision }
  }
  if (tokenizer.startsWith('hf:')) {
    const [repo, revision] = tokenizer.slice(3).split('@')
    return { repository: `deepseek-ai/${repo}`, revision }
  }
  return deepSeekSources[tokenizer as keyof typeof deepSeekSources]
}

async function getGptTokenizer() {
  gptTokenizerPromise ??= Promise.all([
    import('tiktoken/lite'),
    import('tiktoken/encoders/o200k_base.json')
  ]).then(
    ([{ Tiktoken }, encoding]) =>
      new Tiktoken(encoding.bpe_ranks, encoding.special_tokens, encoding.pat_str)
  )
  return gptTokenizerPromise
}

async function fetchVocabJsonWithCache(
  repository: string,
  revision: string,
  filename: string
): Promise<{ data: object; source: string }> {
  const path = `${repository}/resolve/${revision}/${filename}`
  const cacheKey = `https://cache.token-paper.internal/vocab/${path}`

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(vocabCacheName)
      const hit = await cache.match(cacheKey)
      if (hit) {
        return { data: (await hit.json()) as object, source: '本地持久缓存' }
      }
    } catch {
      // CacheStorage may be blocked in private browsing; fall through to network.
    }
  }

  let lastError: unknown
  for (const base of getMirrorBases()) {
    const url = `${base}/${path}`
    try {
      const response = await fetch(url, {
        cache: 'force-cache',
        signal: AbortSignal.timeout(25_000)
      })
      if (!response.ok) throw new Error(`词表加载失败（HTTP ${response.status}）`)
      const text = await response.text()
      const data = JSON.parse(text) as object
      if (typeof caches !== 'undefined') {
        try {
          const cache = await caches.open(vocabCacheName)
          await cache.put(
            cacheKey,
            new Response(text, {
              headers: {
                'content-type': 'application/json',
                'cache-control': 'public, max-age=31536000, immutable'
              }
            })
          )
        } catch {
          // Ignore quota or storage errors; in-memory promise cache still works.
        }
      }
      const host = new URL(base).host
      return { data, source: host }
    } catch (error) {
      lastError = error
    }
  }
  throw lastError instanceof Error ? lastError : new Error('词表镜像源均不可用')
}

async function getHfTokenizer(tokenizer: HfTokenizer) {
  const existing = hfTokenizerPromises.get(tokenizer)
  if (existing) return existing

  const { repository, revision } = resolveHfSpec(tokenizer)
  const request = Promise.all([
    import('@huggingface/tokenizers'),
    fetchVocabJsonWithCache(repository, revision, 'tokenizer.json'),
    fetchVocabJsonWithCache(repository, revision, 'tokenizer_config.json')
  ])
    .then(([{ Tokenizer }, tokenizerFile, configFile]) => ({
      instance: new Tokenizer(tokenizerFile.data, configFile.data),
      source: tokenizerFile.source
    }))
    .catch((error) => {
      hfTokenizerPromises.delete(tokenizer)
      throw error
    })

  hfTokenizerPromises.set(tokenizer, request)
  return request
}

export async function countLocalTokens(
  tokenizer: LocalTokenizer,
  text: string,
  options: { includePieces?: boolean } = {}
): Promise<LocalTokenResult> {
  if (!text) return { count: 0, ids: [], pieces: [], mode: 'local-exact' }

  if (tokenizer === 'o200k_base') {
    const instance = await getGptTokenizer()
    const ids = Array.from(instance.encode_ordinary(text))
    const pieces = options.includePieces
      ? ids
          .slice(0, tokenPiecePreviewLimit)
          .map((id) => decodeTokenBytes(id, instance.decode_single_token_bytes(id)))
      : []
    return { count: ids.length, ids, pieces, mode: 'local-exact', vocabSource: '内置 WASM' }
  }

  const { instance, source } = await getHfTokenizer(tokenizer)
  const encoding = instance.encode(text, { add_special_tokens: false })
  const ids = encoding.ids.map(Number)
  const pieces = options.includePieces
    ? ids.slice(0, tokenPiecePreviewLimit).map((id, index) => {
        const decoded = instance.decode([id], {
          skip_special_tokens: false,
          clean_up_tokenization_spaces: false
        })
        if (decoded && !decoded.includes('\uFFFD'))
          return { id, value: decoded, kind: 'text' as const }
        const rawToken = encoding.tokens[index] ?? instance.id_to_token(id) ?? `#${id}`
        const bytes = decodeByteLevelToken(rawToken)
        if (bytes) return decodeTokenBytes(id, bytes)
        return {
          id,
          value: rawToken,
          kind: 'vocabulary' as const
        }
      })
    : []
  return { count: ids.length, ids, pieces, mode: 'local-exact', vocabSource: source }
}

function decodeTokenBytes(id: number, bytes: Uint8Array): LocalTokenPiece {
  try {
    return { id, value: utf8Decoder.decode(bytes), kind: 'text' }
  } catch {
    const value = Array.from(
      bytes,
      (byte) => `\\x${byte.toString(16).padStart(2, '0').toUpperCase()}`
    ).join('')
    return { id, value, kind: 'bytes' }
  }
}

function decodeByteLevelToken(token: string) {
  const bytes: number[] = []
  for (const character of token) {
    const byte = byteLevelUnicodeToByte.get(character)
    if (byte === undefined) return undefined
    bytes.push(byte)
  }
  return Uint8Array.from(bytes)
}

function createByteLevelDecoder() {
  const bytes = [
    ...inclusiveRange(33, 126),
    ...inclusiveRange(161, 172),
    ...inclusiveRange(174, 255)
  ]
  const unicodePoints = [...bytes]
  const visibleBytes = new Set(bytes)
  let extra = 0

  for (let byte = 0; byte < 256; byte += 1) {
    if (visibleBytes.has(byte)) continue
    bytes.push(byte)
    unicodePoints.push(256 + extra)
    extra += 1
  }

  return new Map(unicodePoints.map((point, index) => [String.fromCodePoint(point), bytes[index]]))
}

function inclusiveRange(start: number, end: number) {
  return Array.from({ length: end - start + 1 }, (_, index) => start + index)
}

export function getTokenizerSource(tokenizer: LocalTokenizer) {
  if (tokenizer === 'o200k_base') return 'https://github.com/openai/tiktoken'
  const { repository, revision } = resolveHfSpec(tokenizer)
  return `https://huggingface.co/${repository}/resolve/${revision}/tokenizer.json`
}

export function getTokenizerMirrorHosts() {
  return getMirrorBases().map((base) => new URL(base).host)
}
