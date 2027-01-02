import { pageMetadata } from '@/lib/site'

export const metadata = pageMetadata('/mcp-guide')

export default function Guide() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-14 leading-7">
      <p className="font-mono text-xs text-cyan-700 dark:text-cyan-400">TOKEN PAPER / MCP</p>
      <h1 className="mt-3 mb-5 text-3xl font-bold">让 Agent 检查 Token 预算</h1>
      <p>
        在支持 Streamable HTTP 的客户端中添加远程 MCP 服务，无需密钥。也可以直接读取{' '}
        <a className="underline" href="/api/models">
          模型目录 JSON
        </a>
        。
      </p>
      <pre className="my-6 overflow-auto rounded-xl bg-slate-950 p-5 text-sm text-slate-100">
        {JSON.stringify(
          { mcpServers: { 'token-paper': { url: 'https://token.ljhboard.cn/mcp' } } },
          null,
          2
        )}
      </pre>
      <dl className="space-y-5">
        {[
          [
            'list_models',
            '查询现行模型 ID、窗口大小、输出额度（含 GPT、DeepSeek、Gemini 及已核验开源词表）和目录更新时间。'
          ],
          [
            'count_tokens',
            '传入 text 和可选 model，单次最多 32 KiB。缺省或 gpt-* 使用 o200k_base；deepseek-flash / deepseek-v4-pro 在 Go 服务本地运行固定版本 BPE（不调用付费 API）；gemini-* 需自建实例配置 GEMINI_API_KEY 才启用。不含消息模板、工具和附件开销。'
          ],
          [
            'context_budget',
            '传入 model、inputTokens 和可选的 reserveOutput，检查剩余输入空间。例如输入 930000，gpt-6.2-sol 会超出 8000。'
          ],
          [
            'estimate_cost',
            '传入 model、inputTokens、cachedReadTokens、outputTokens、requestsPerDay 和 days，基于已核验官方价表（含长上下文阶梯）或自定义单价估算单次与周期费用；未知单价显式返回 null，绝不按免费计算。'
          ]
        ].map(([name, description]) => (
          <div key={name}>
            <dt className="font-mono font-bold">{name}</dt>
            <dd>{description}</dd>
          </div>
        ))}
      </dl>
      <p className="my-6 border-l-2 border-amber-500 pl-4">
        远程计数会把文字发送到本站 Go
        服务。服务不记录正文，也不会在公共实例把文本转发给模型厂商。请勿发送密钥或隐私内容。敏感文本请用
        <a href="/tokenizer" className="underline">
          浏览器本地分词
        </a>
        。
      </p>
      <p>
        请求体上限 64 KiB。遇到 429 请稍后重试。
        <a className="underline" href="https://github.com/ljh12138164/token-paper">
          查看开源代码
        </a>
      </p>
    </main>
  )
}
