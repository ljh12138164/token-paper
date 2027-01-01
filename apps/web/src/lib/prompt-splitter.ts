export type PromptChunk = {
  body: string
  content: string
  tokens: number
}

type CountTokens = (text: string) => Promise<number>

export async function splitPrompt(
  text: string,
  maxTokens: number,
  instruction: string,
  countTokens: CountTokens
): Promise<PromptChunk[]> {
  if (!text) return []
  const suffix = instruction.trim() ? `\n\n${instruction.trim()}` : ''
  const suffixTokens = await countTokens(suffix)
  const bodyBudget = maxTokens - suffixTokens
  if (bodyBudget < 1) throw new Error('附加指令已经超过每块的 Token 上限')

  const units = text.match(/[\s\S]*?(?:\n{2,}|$)/g)?.filter(Boolean) ?? [text]
  const bodies: string[] = []
  let current = ''

  for (const unit of units) {
    const candidate = current + unit
    if ((await countTokens(candidate)) <= bodyBudget) {
      current = candidate
      continue
    }
    if (current) bodies.push(current)
    const parts = await splitOversized(unit, bodyBudget, countTokens)
    bodies.push(...parts.slice(0, -1))
    current = parts.at(-1) ?? ''
  }
  if (current) bodies.push(current)

  return Promise.all(
    bodies.map(async (body) => {
      const content = body + suffix
      const tokens = await countTokens(content)
      if (tokens > maxTokens) throw Error('附加指令后超出上限，请缩短指令')
      return { body, content, tokens }
    })
  )
}

async function splitOversized(text: string, budget: number, countTokens: CountTokens) {
  const parts: string[] = []
  let remaining = text

  while (remaining && (await countTokens(remaining)) > budget) {
    const codePoints = Array.from(remaining)
    if ((await countTokens(codePoints[0] ?? '')) > budget) {
      throw new Error('Token 上限过小，连正文中的第一个字符都无法容纳')
    }

    let low = 1
    let high = codePoints.length
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if ((await countTokens(codePoints.slice(0, middle).join(''))) <= budget) low = middle
      else high = middle - 1
    }

    let boundary = codePoints.slice(0, low).join('').length
    const prefix = remaining.slice(0, boundary)
    const sentenceMatches = Array.from(prefix.matchAll(/[。！？.!?][”’"')\]]?\s*/g))
    const lastSentence = sentenceMatches.at(-1)
    const sentenceBoundary =
      lastSentence?.index === undefined ? -1 : lastSentence.index + lastSentence[0].length
    const whitespaceBoundary =
      Math.max(
        remaining.lastIndexOf('\n', boundary - 1),
        remaining.lastIndexOf(' ', boundary - 1)
      ) + 1
    const preferred =
      sentenceBoundary >= Math.floor(boundary * 0.6) ? sentenceBoundary : whitespaceBoundary
    if (preferred >= Math.floor(boundary * 0.6)) boundary = preferred
    if (boundary < 1) throw new Error('无法在当前 Token 上限内生成有效分块')

    parts.push(remaining.slice(0, boundary))
    remaining = remaining.slice(boundary)
  }
  if (remaining) parts.push(remaining)
  return parts
}
