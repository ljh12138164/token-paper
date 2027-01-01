const { createRequire } = require('node:module')
const web = createRequire(require.resolve('../apps/web/package.json'))
const { Tokenizer } = web('@huggingface/tokenizers')
const assert = require('node:assert/strict')
const fs = require('node:fs')

const args = process.argv.slice(2)
const generic = args.includes('--generic')
const dir = args.find((a) => !a.startsWith('--'))
if (!dir) throw new Error('Usage: node scripts/verify-vocab.cjs [--generic] <dir>')

const read = (file) => JSON.parse(fs.readFileSync(dir + '/' + file, 'utf8'))
const tj = read('tokenizer.json')
const tok = new Tokenizer(tj, read('tokenizer_config.json'))
const usesNfc = tj.normalizer?.type === 'NFC'

if (!generic) {
  for (const [text, ids] of [
    ['hello world', [33310, 2058]],
    ['你好，世界', [30594, 303, 3427]],
    ['🧑‍💻', [91825, 242, 46088, 23903, 122]]
  ]) {
    assert.deepEqual(tok.encode(text, { add_special_tokens: false }).ids.map(Number), ids)
  }
}

for (const text of [
  'hello world',
  '你好，世界',
  'const 变量 = 123.4',
  'line1\r\nline2',
  '{"键":"值"}',
  '🧑‍💻',
  'e\u0301',
  ...(generic ? [] : ['<｜System｜>'])
]) {
  const ids = tok.encode(text, { add_special_tokens: false }).ids
  assert.ok(ids.length > 0, `empty encoding for ${JSON.stringify(text)}`)
  const decoded = tok.decode(ids, {
    skip_special_tokens: false,
    clean_up_tokenization_spaces: false
  })
  const expected = usesNfc ? text.normalize('NFC') : text
  assert.equal(decoded, expected, `roundtrip mismatch for ${JSON.stringify(text)}`)
}
