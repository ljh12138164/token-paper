import { describe, expect, it } from 'vitest'
import { countRequestSchema } from './index'

describe('countRequestSchema', () => {
  it('accepts provider text input', () => {
    expect(
      countRequestSchema.parse({ provider: 'gemini', model: 'gemini-3.7-flash', text: '你好' })
    ).toMatchObject({ provider: 'gemini', text: '你好' })
  })

  it('rejects an empty request', () => {
    expect(() =>
      countRequestSchema.parse({ provider: 'gemini', model: 'gemini-flash', text: '' })
    ).toThrow('请输入文本或选择文件')
  })
})
