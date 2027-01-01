import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { generateSW } from 'workbox-build'

export async function generateServiceWorker(exportDir = 'out') {
  const resolvedDir = path.resolve(exportDir)
  const swDest = path.join(resolvedDir, 'sw.js')

  const result = await generateSW({
    globDirectory: resolvedDir,
    globPatterns: ['**/*.{html,js,css,svg,woff2,json,png,ico,txt}'],
    globIgnores: ['sw.js', 'workbox-*.js', '**/*.map'],
    swDest,
    inlineWorkboxRuntime: true,
    skipWaiting: true,
    clientsClaim: true,
    cleanupOutdatedCaches: true,
    maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
    sourcemap: false,
    runtimeCaching: [
      {
        urlPattern: /^https?:\/\/(?:token-api\.ljhboard\.cn|localhost:\d+|127\.0\.0\.1:\d+)\/.*$/,
        handler: 'NetworkOnly'
      },
      {
        urlPattern: /^https:\/\/(?:[a-zA-Z0-9-]+\.)*huggingface\.co\/.*\.json(?:\?.*)?$/,
        handler: 'CacheFirst',
        options: {
          cacheName: 'tokenizer-vocab-cache',
          expiration: {
            maxEntries: 4,
            maxAgeSeconds: 30 * 24 * 60 * 60,
            purgeOnQuotaError: true
          },
          cacheableResponse: {
            statuses: [0, 200]
          }
        }
      }
    ]
  })

  return result
}

async function main() {
  const exportDir = process.argv[2] ?? 'out'
  const result = await generateServiceWorker(exportDir)
  console.log(
    `[SW] Generated ${result.filePaths.length} service worker files, precaching ${result.count} files (${result.size} bytes).`
  )
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await main()
}
