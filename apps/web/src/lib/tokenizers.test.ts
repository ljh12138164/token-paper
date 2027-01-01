import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => vi.unstubAllGlobals())

describe('local tokenizers', () => {
  it('does not request the DeepSeek vocabulary when the module loads', async () => {
    const request = vi.fn()
    vi.stubGlobal('fetch', request)

    const module = await import('./tokenizers')

    expect(module.getTokenizerSource('deepseek-v3')).toContain(
      'e815299b0bcbac849fa540c768ef21845365c9eb'
    )
    expect(module.getTokenizerSource('deepseek-r1')).toContain(
      '56d4cbbb4d29f4355bab4b9a39ccb717a14ad5ad'
    )
    expect(module.getTokenizerSource('deepseek-v4')).toContain(
      '60d8d70770c6776ff598c94bb586a859a38244f1'
    )
    expect(
      module.getTokenizerSource(
        'hf-full:Qwen/Qwen3.5-397B-A17B@8472618112abcbd45acbcdc58436aff4233c23f7'
      )
    ).toBe(
      'https://huggingface.co/Qwen/Qwen3.5-397B-A17B/resolve/8472618112abcbd45acbcdc58436aff4233c23f7/tokenizer.json'
    )
    expect(module.getTokenizerMirrorHosts()).toContain('hf-mirror.com')
    expect(request).not.toHaveBeenCalled()
  })

  it('matches o200k_base golden token IDs and treats special-looking text as ordinary text', async () => {
    const { countLocalTokens } = await import('./tokenizers')

    await expect(countLocalTokens('o200k_base', 'hello world')).resolves.toMatchObject({
      count: 2,
      ids: [24912, 2375]
    })
    await expect(countLocalTokens('o200k_base', '你好，世界')).resolves.toMatchObject({
      count: 3,
      ids: [177519, 979, 28428]
    })
    await expect(countLocalTokens('o200k_base', '<|endoftext|>')).resolves.toMatchObject({
      count: 7,
      ids: [27, 91, 419, 1440, 919, 91, 29]
    })
  })

  it('returns readable GPT pieces and lossless byte escapes when requested', async () => {
    const { countLocalTokens } = await import('./tokenizers')

    await expect(
      countLocalTokens('o200k_base', 'hello world', { includePieces: true })
    ).resolves.toMatchObject({
      pieces: [
        { id: 24912, value: 'hello', kind: 'text' },
        { id: 2375, value: ' world', kind: 'text' }
      ]
    })

    const emoji = await countLocalTokens('o200k_base', '🤖‍🚀', { includePieces: true })
    expect(
      emoji.pieces.some((piece) => piece.kind === 'bytes' && piece.value.startsWith('\\x'))
    ).toBe(true)

    const longInput = await countLocalTokens('o200k_base', 'a '.repeat(250), {
      includePieces: true
    })
    expect(longInput.count).toBeGreaterThan(200)
    expect(longInput.pieces).toHaveLength(200)
  })
})

const describeDeepSeekGolden = process.env.RUN_DEEPSEEK_GOLDEN === '1' ? describe : describe.skip

describeDeepSeekGolden('revision-pinned DeepSeek golden IDs', () => {
  it.each(['deepseek-r1', 'deepseek-v4'] as const)(
    'matches %s representative IDs',
    async (tokenizer) => {
      const { countLocalTokens } = await import('./tokenizers')

      await expect(countLocalTokens(tokenizer, 'hello world')).resolves.toMatchObject({
        count: 2,
        ids: [33310, 2058]
      })
      await expect(countLocalTokens(tokenizer, '你好，世界')).resolves.toMatchObject({
        count: 3,
        ids: [30594, 303, 3427]
      })
      await expect(countLocalTokens(tokenizer, '🧑‍💻')).resolves.toMatchObject({
        count: 5,
        ids: [91825, 242, 46088, 23903, 122]
      })

      const emoji = await countLocalTokens(tokenizer, '🧑‍💻', { includePieces: true })
      expect(emoji.pieces[0]).toMatchObject({ kind: 'bytes' })
      expect(emoji.pieces[0]?.value).toMatch(/^\\x/)
    },
    60_000
  )
})
