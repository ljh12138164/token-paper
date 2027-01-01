import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { generateEarlyHintsMap } from './generate-early-hints.mjs'

async function withStaticExport(files, run) {
  const exportDir = await mkdtemp(path.join(tmpdir(), 'token-paper-early-hints-'))
  try {
    for (const [relativePath, contents] of Object.entries(files)) {
      const filePath = path.join(exportDir, relativePath)
      await mkdir(path.dirname(filePath), { recursive: true })
      await writeFile(filePath, contents, 'utf8')
    }
    await run(exportDir)
  } finally {
    await rm(exportDir, { recursive: true, force: true })
  }
}

test('maps exported routes to stylesheet preload hints', async () => {
  await withStaticExport(
    {
      'index.html': '<link rel="stylesheet" href="/_next/static/root.css">',
      'tokenizer.html': "<link href='/_next/static/tool.css' rel='stylesheet'>"
    },
    async (exportDir) => {
      assert.equal(
        await generateEarlyHintsMap(exportDir),
        `map $request_uri $early_hints_request_path {
    ~^([^?]*) $1;
}

map $early_hints_request_path $early_hints_link {
    default "";

    "/" "</_next/static/root.css>; rel=preload; as=style";
    "/tokenizer" "</_next/static/tool.css>; rel=preload; as=style";
}
`
      )
    }
  )
})

test('preserves preconnects and excludes dns-prefetch and scripts', async () => {
  await withStaticExport(
    {
      'index.html': `
        <link rel="preconnect" href="https://static.example.com" crossorigin>
        <link rel="dns-prefetch" href="https://analytics.example.com">
        <link rel="preload" as="script" href="/runtime.js">
      `
    },
    async (exportDir) => {
      assert.match(
        await generateEarlyHintsMap(exportDir),
        /<https:\/\/static\.example\.com>; rel=preconnect; crossorigin=anonymous/
      )
      assert.doesNotMatch(await generateEarlyHintsMap(exportDir), /analytics|runtime/)
    }
  )
})

test('skips exported error pages', async () => {
  await withStaticExport(
    {
      '404.html': '<link rel="stylesheet" href="/error.css">',
      '_not-found.html': '<link rel="stylesheet" href="/not-found.css">',
      'about.html': '<link rel="stylesheet" href="/about.css">'
    },
    async (exportDir) => {
      const config = await generateEarlyHintsMap(exportDir)
      assert.match(config, /"\/about"/)
      assert.doesNotMatch(config, /error|not-found/)
    }
  )
})
