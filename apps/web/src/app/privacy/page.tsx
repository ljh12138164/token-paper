import { pageMetadata } from '@/lib/site'

export const metadata = pageMetadata('/privacy')

export default function PrivacyPage() {
  return (
    <main className="relative overflow-hidden pb-16 sm:pb-24">
      {/* Background Glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 size-[640px] rounded-full bg-cyan-500/10 blur-[130px]"
      />

      <div className="relative mx-auto max-w-[1120px] px-5 pt-12 sm:px-8 sm:pt-16">
        <article className="max-w-3xl">
          <span className="font-mono text-xs font-semibold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
            SECURITY PROTOCOLS {'//'} PRIVACY
          </span>
          <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl sm:leading-[1.15]">
            什么留在浏览器，什么会发给模型平台。
          </h1>
          <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-400">
            远程 MCP 计数将文本交给本站 Go 服务处理，不记录请求正文。网页中 GPT 与 DeepSeek
            的原始文本计数在浏览器内完成。Gemini 计数需要经本站 Cloudflare Worker 转发到 Google 官方
            countTokens 接口。
          </p>

          <div className="mt-12 rounded-2xl border border-slate-200/80 bg-white/80 p-6 sm:p-9 shadow-sm backdrop-blur-xl divide-y divide-slate-200 dark:border-white/10 dark:bg-[#0d121c]/70 dark:shadow-2xl dark:divide-white/[0.08]">
            {[
              [
                '本地模式',
                'GPT 使用 tiktoken.js；DeepSeek 只在选择对应模型后加载固定版本的官方词表。输入正文不会上传到本站服务器。'
              ],
              [
                'Gemini 官方计数',
                '文本以及你主动选择的 PDF 或图片会发送到 Google。Worker 不持久化正文，但上游平台仍适用其自己的数据处理条款。'
              ],
              [
                '日志与密钥',
                'Worker 只记录必要的状态码和错误类别，不记录提示词正文。Google API 密钥保存在 Cloudflare Secret 中，不发送到浏览器。'
              ],
              [
                '文件边界',
                '当前只接受有大小限制的 PDF、PNG、JPEG、WebP 与 GIF。不要上传包含敏感信息的文件。'
              ],
              ['访问统计', '本站使用 Umami 统计匿名化的访问与页面使用情况，不使用侵入性 Cookie。'],
              [
                '广告服务',
                '本站加载 Google AdSense 以支持站点运营。广告是否展示及其个性化方式由 Google、站点审核状态和适用的用户同意设置决定。'
              ]
            ].map(([title, text]) => (
              <section
                key={title}
                className="grid gap-3 py-6 sm:grid-cols-[180px_1fr] first:pt-0 last:pb-0"
              >
                <h2 className="text-sm sm:text-base font-semibold text-cyan-700 dark:text-cyan-400">
                  {title}
                </h2>
                <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {text}
                </p>
              </section>
            ))}
          </div>
        </article>
      </div>
    </main>
  )
}
