// Sitemap Parser Service
import type { SitemapEntry } from '@/shared/types';

interface ParsedSitemap {
  urls: SitemapEntry[];
  sitemapUrls: string[]; // For sitemap index files
}

// Simple XML tag extraction using regex (lightweight for Cloudflare Workers)
function extractTagContent(xml: string, tag: string): string[] {
  const regex = new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`, 'gi');
  const matches: string[] = [];
  let match;
  while ((match = regex.exec(xml)) !== null) {
    matches.push(match[1].trim());
  }
  return matches;
}

function extractUrlsets(xml: string): string[] {
  const regex = /<url>([\s\S]*?)<\/url>/gi;
  const matches: string[] = [];
  let match;
  while ((match = regex.exec(xml)) !== null) {
    matches.push(match[1]);
  }
  return matches;
}

function extractSitemapEntries(xml: string): string[] {
  const regex = /<sitemap>([\s\S]*?)<\/sitemap>/gi;
  const matches: string[] = [];
  let match;
  while ((match = regex.exec(xml)) !== null) {
    matches.push(match[1]);
  }
  return matches;
}

function parseUrlEntry(urlXml: string): SitemapEntry | null {
  const locs = extractTagContent(urlXml, 'loc');
  if (locs.length === 0) return null;

  const lastmods = extractTagContent(urlXml, 'lastmod');
  const priorities = extractTagContent(urlXml, 'priority');
  const changefreqs = extractTagContent(urlXml, 'changefreq');

  return {
    loc: decodeXmlEntities(locs[0]),
    lastmod: lastmods[0] || undefined,
    priority: priorities[0] ? parseFloat(priorities[0]) : undefined,
    changefreq: changefreqs[0] || undefined,
  };
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

export async function fetchSitemap(url: string, userAgent: string): Promise<string> {
  const response = await fetch(url, {
    headers: {
      'User-Agent': userAgent,
      'Accept': 'application/xml, text/xml, */*',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch sitemap: ${response.status} ${response.statusText}`);
  }

  return await response.text();
}

export function parseSitemap(xml: string): ParsedSitemap {
  const result: ParsedSitemap = {
    urls: [],
    sitemapUrls: [],
  };

  // Check if this is a sitemap index
  const isSitemapIndex = xml.includes('<sitemapindex');

  if (isSitemapIndex) {
    // Parse sitemap index
    const sitemapEntries = extractSitemapEntries(xml);
    for (const entry of sitemapEntries) {
      const locs = extractTagContent(entry, 'loc');
      if (locs.length > 0) {
        result.sitemapUrls.push(decodeXmlEntities(locs[0]));
      }
    }
  } else {
    // Parse regular sitemap
    const urlEntries = extractUrlsets(xml);
    for (const urlXml of urlEntries) {
      const entry = parseUrlEntry(urlXml);
      if (entry) {
        result.urls.push(entry);
      }
    }
  }

  return result;
}

export async function crawlSitemap(
  sitemapUrl: string,
  userAgent: string,
  maxUrls: number = 500
): Promise<SitemapEntry[]> {
  const allUrls: SitemapEntry[] = [];
  const pendingSitemaps: string[] = [sitemapUrl];
  const visitedSitemaps = new Set<string>();

  while (pendingSitemaps.length > 0 && allUrls.length < maxUrls) {
    const currentSitemap = pendingSitemaps.shift()!;

    if (visitedSitemaps.has(currentSitemap)) continue;
    visitedSitemaps.add(currentSitemap);

    try {
      const xml = await fetchSitemap(currentSitemap, userAgent);
      const parsed = parseSitemap(xml);

      // Add URLs
      for (const entry of parsed.urls) {
        if (allUrls.length >= maxUrls) break;
        allUrls.push(entry);
      }

      // Add nested sitemaps to queue
      for (const nestedSitemap of parsed.sitemapUrls) {
        if (!visitedSitemaps.has(nestedSitemap)) {
          pendingSitemaps.push(nestedSitemap);
        }
      }
    } catch (error) {
      console.error(`Failed to parse sitemap ${currentSitemap}:`, error);
      // Continue with other sitemaps
    }
  }

  return allUrls;
}

export function extractBaseUrl(sitemapUrl: string): string {
  try {
    const url = new URL(sitemapUrl);
    return `${url.protocol}//${url.host}`;
  } catch {
    return '';
  }
}

export function isValidSitemapUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}
