import { describe, expect, it } from 'vitest'
import { guard } from './catalog'

const limit = { contextWindow: 1000, maxOutput: 100 }
const catalog = {
  gpt: [{ id: 'gpt-6-luna', ...limit }],
  deepseek: [],
  gemini: ['a', 'b', 'c'].map((id) => ({ id, ...limit })),
  updated: '2027-01-01T00:00:00.000Z'
}
describe('publication guard', () => {
  it('rejects duplicate rows, mass removals and impossible budgets', () => {
    expect(() => guard(catalog, catalog)).not.toThrow()
    expect(() => guard(catalog, { ...catalog, gemini: catalog.gemini.slice(0, 1) })).toThrow(
      /mass removal/
    )
    expect(() => guard(null, { ...catalog, gpt: [...catalog.gpt, ...catalog.gpt] })).toThrow(
      /duplicate/
    )
    expect(() => guard(null, { ...catalog, gpt: [{ ...catalog.gpt[0], maxInput: 1100 }] })).toThrow(
      /limits/
    )
    expect(() =>
      guard(null, {
        ...catalog,
        extra: [
          {
            id: 'qwen-3.5',
            provider: 'qwen',
            label: 'Qwen 3.5',
            repository: 'Qwen/Qwen3.5-397B-A17B',
            revision: '8472618112abcbd45acbcdc58436aff4233c23f7',
            contextWindow: 262144,
            maxOutput: 65536
          }
        ]
      })
    ).not.toThrow()
  })
})
