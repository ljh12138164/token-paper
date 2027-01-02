import type { MetadataRoute } from 'next'
import { initialModels } from '@/lib/models-data'
import { site } from '@/lib/site'

export const dynamic = 'force-static'

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPages: MetadataRoute.Sitemap = site.pages.map((page) => ({
    url: new URL(page.path, site.url).href,
    changeFrequency: 'monthly',
    priority: page.priority
  }))
  const modelPages: MetadataRoute.Sitemap = [
    {
      url: new URL('/models', site.url).href,
      changeFrequency: 'weekly',
      priority: 0.8
    },
    ...initialModels.map((m) => ({
      url: new URL(`/models/${m.id}`, site.url).href,
      changeFrequency: 'monthly' as const,
      priority: 0.7
    }))
  ]
  return [...staticPages, ...modelPages]
}
