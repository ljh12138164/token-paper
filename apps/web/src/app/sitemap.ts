import type { MetadataRoute } from 'next'
import { site } from '@/lib/site'

export const dynamic = 'force-static'

export default function sitemap(): MetadataRoute.Sitemap {
  return site.pages.map((page) => ({
    url: new URL(page.path, site.url).href,
    changeFrequency: 'monthly',
    priority: page.priority
  }))
}
