import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { generateServiceWorker } from './generate-sw.mjs'

async function withStaticExport(files, run) {
  const exportDir = await mkdtemp(path.join(tmpdir(), 'token-paper-sw-test-'))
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

test('generates self-contained sw.js without external CDN dependencies', async () => {
  await withStaticExport(
    {
      'index.html': '<!DOCTYPE html><html><head><title>Home</title></head><body>Home</body></html>',
      'tokenizer.html':
        '<!DOCTYPE html><html><head><title>Tool</title></head><body>Tool</body></html>',
      '_next/static/chunks/app.js': 'console.log("app chunk");',
      '_next/static/css/style.css': 'body { margin: 0; }'
    },
    async (exportDir) => {
      const result = await generateServiceWorker(exportDir)
      assert.equal(result.count, 4)
      assert.equal(result.warnings.length, 0)

      const swContent = await readFile(path.join(exportDir, 'sw.js'), 'utf8')
      // Ensure zero external CDN imports
      assert.ok(!swContent.includes('storage.googleapis.com'))
      assert.ok(!swContent.includes('importScripts('))

      // Ensure HuggingFace runtime caching and quota protection are configured
      assert.ok(swContent.includes('tokenizer-vocab-cache'))
      assert.ok(swContent.includes('huggingface'))

      // Ensure API route network-only handling is configured
      assert.ok(swContent.includes('token-api'))
      assert.ok(swContent.includes('NetworkOnly') || swContent.includes('networkTimeoutSeconds'))

      // Ensure precache manifest contains our static files
      assert.ok(swContent.includes('index.html'))
      assert.ok(swContent.includes('tokenizer.html'))
      assert.ok(swContent.includes('_next/static/chunks/app.js'))
    }
  )
})
