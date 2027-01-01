import type { LocalTokenizer } from '@/lib/models'

export type LocalTokenResult = {
  count: number
  ids: number[]
  pieces: LocalTokenPiece[]
  mode: 'local-exact'
}

export type LocalTokenPiece = {
  id: number
  value: string
  kind: 'text' | 'bytes' | 'vocabulary'
}

const tokenPiecePreviewLimit = 200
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

type DeepSeekTokenizer = Exclude<LocalTokenizer, 'o200k_base'>

let gptTokenizerPromise: Promise<import('tiktoken/lite').Tiktoken> | undefined
const deepSeekTokenizerPromises = new Map<
  DeepSeekTokenizer,
  Promise<import('@huggingface/tokenizers').Tokenizer>
>()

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

function getDeepSeekBase(tokenizer: DeepSeekTokenizer) {
  if (tokenizer.startsWith('hf:')) {
    const [repo, revision] = tokenizer.slice(3).split('@')
    return `https://huggingface.co/deepseek-ai/${repo}/resolve/${revision}`
  }
  const source = deepSeekSources[tokenizer as keyof typeof deepSeekSources]
  return `https://huggingface.co/${source.repository}/resolve/${source.revision}`
}

async function getDeepSeekTokenizer(tokenizer: DeepSeekTokenizer) {
  const existing = deepSeekTokenizerPromises.get(tokenizer)
  if (existing) return existing

  const base = getDeepSeekBase(tokenizer)
  const request = Promise.all([
    import('@huggingface/tokenizers'),
    fetch(`${base}/tokenizer.json`).then(assertJsonResponse),
    fetch(`${base}/tokenizer_config.json`).then(assertJsonResponse)
  ])
    .then(
      ([{ Tokenizer }, tokenizerJson, tokenizerConfig]) =>
        new Tokenizer(tokenizerJson, tokenizerConfig)
    )
    .catch((error) => {
      deepSeekTokenizerPromises.delete(tokenizer)
      throw error
    })

  deepSeekTokenizerPromises.set(tokenizer, request)
  return request
}

async function assertJsonResponse(response: Response) {
  if (!response.ok) throw new Error(`词表加载失败（HTTP ${response.status}）`)
  return response.json() as Promise<object>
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
    return { count: ids.length, ids, pieces, mode: 'local-exact' }
  }

  const instance = await getDeepSeekTokenizer(tokenizer)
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
  return { count: ids.length, ids, pieces, mode: 'local-exact' }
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
  return `${getDeepSeekBase(tokenizer)}/tokenizer.json`
}
