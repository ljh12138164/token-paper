import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const web = createRequire(new URL('../apps/web/package.json', import.meta.url))
const { Tiktoken } = web('tiktoken/lite')
const encoding = web('tiktoken/encoders/o200k_base.json')

const enc = new Tiktoken(encoding.bpe_ranks, encoding.special_tokens, encoding.pat_str)

const golden = [
  ['hello world', [24912, 2375]],
  ['你好，世界', [177519, 979, 28428]],
  ['<|endoftext|>', [27, 91, 419, 1440, 919, 91, 29]]
]

for (const [text, expected] of golden) {
  const actual = Array.from(enc.encode_ordinary(text))
  assert.deepEqual(actual, expected, `o200k_base mismatch for ${JSON.stringify(text)}`)
}

const roundtripSamples = [
  'const 变量 = 123.4',
  'line1\r\nline2',
  '{"键":"值"}',
  'e\u0301',
  '🧑‍💻',
  '<｜System｜>'
]

const decoder = new TextDecoder('utf-8', { fatal: true })
for (const text of roundtripSamples) {
  const ids = Array.from(enc.encode_ordinary(text))
  const decoded = decoder.decode(enc.decode(new Uint32Array(ids)))
  assert.equal(decoded, text, `o200k_base roundtrip failed for ${JSON.stringify(text)}`)
}

if (process.argv.includes('--check-official')) {
  const pageRes = await fetch('https://developers.openai.com/api/docs/tokenizer', {
    headers: { 'User-Agent': 'TokenPaper-Verify/1.0' },
    signal: AbortSignal.timeout(15_000)
  })
  assert.ok(pageRes.ok, `OpenAI tokenizer page returned HTTP ${pageRes.status}`)
  const html = await pageRes.text()
  const match = html.match(/component-url="([^"]*[Tt]okenizer[^"]*)"/)
  assert.ok(match, 'Could not find OpenAI tokenizer component bundle URL')
  const jsUrl = new URL(match[1], 'https://developers.openai.com').toString()
  const jsRes = await fetch(jsUrl, {
    headers: { 'User-Agent': 'TokenPaper-Verify/1.0' },
    signal: AbortSignal.timeout(15_000)
  })
  assert.ok(jsRes.ok, `OpenAI tokenizer JS returned HTTP ${jsRes.status}`)
  const js = await jsRes.text()
  assert.ok(
    /value:\s*[`'"]o200k_base[`'"],\s*label:\s*[`'"][^`'"]*GPT-6\.x/.test(js),
    'OpenAI tokenizer bundle no longer maps GPT-6.x to o200k_base'
  )
  console.log(`Official mapping verified: GPT-6.x -> o200k_base (${jsUrl})`)
}

console.log(
  `o200k_base check passed (${golden.length} golden + ${roundtripSamples.length} roundtrip)`
)
