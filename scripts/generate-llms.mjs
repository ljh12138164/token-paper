import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const webRoot = path.join(repositoryRoot, 'apps', 'web')

export function renderLlms(config) {
  const sections = new Map()
  for (const page of config.pages) {
    const pages = sections.get(page.section) ?? []
    pages.push(page)
    sections.set(page.section, pages)
  }

  const lines = [
    `# ${config.name}`,
    '',
    `> ${config.description}`,
    '',
    'Token Paper 是一组免费、无需登录的 AI 文本测量工具。GPT 与 DeepSeek 尽量在浏览器本地处理；Gemini 计数仅在用户主动操作后请求官方接口。',
    ''
  ]

  for (const [section, pages] of sections) {
    lines.push(`## ${section}`, '')
    for (const page of pages) {
      lines.push(`- [${page.title}](${new URL(page.path, config.url).href}): ${page.description}`)
    }
    lines.push('')
  }

  lines.push('## 站点资源', '')
  lines.push(`- [XML Sitemap](${config.url}/sitemap.xml): 公开页面索引。`, '')
  return `${lines.join('\n')}\n`
}

async function main() {
  const config = JSON.parse(await readFile(path.join(webRoot, 'site.config.json'), 'utf8'))
  const contents = renderLlms(config)
  const publicDir = path.join(webRoot, 'public')
  const outDir = path.join(webRoot, 'out')

  await mkdir(publicDir, { recursive: true })
  await writeFile(path.join(publicDir, 'llms.txt'), contents, 'utf8')
  await mkdir(outDir, { recursive: true })
  await writeFile(path.join(outDir, 'llms.txt'), contents, 'utf8')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main()
}
