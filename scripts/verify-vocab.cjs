const { createRequire } = require('node:module')
const web = createRequire(require.resolve('../apps/web/package.json'))
const { Tokenizer } = web('@huggingface/tokenizers')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const read = (file) => JSON.parse(fs.readFileSync(process.argv[2] + '/' + file, 'utf8'))
const tok = new Tokenizer(read('tokenizer.json'), read('tokenizer_config.json'))
for (const [text, ids] of [
  ['hello world', [33310, 2058]],
  ['你好，世界', [30594, 303, 3427]],
  ['🧑‍💻', [91825, 242, 46088, 23903, 122]]
]) {
  assert.deepEqual(tok.encode(text, { add_special_tokens: false }).ids.map(Number), ids)
}
for (const text of [
  'const 变量 = 123.4',
  'line1\r\nline2',
  '{"键":"值"}',
  'e\u0301',
  '<｜System｜>'
]) {
  const ids = tok.encode(text, { add_special_tokens: false }).ids
  assert.equal(
    tok.decode(ids, { skip_special_tokens: false, clean_up_tokenization_spaces: false }),
    text
  )
}
