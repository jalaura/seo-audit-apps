// HTML Parser Service - Lightweight HTML parsing for Cloudflare Workers
import type { PageAnalysisResult, ImageData } from '@/shared/types';

// Simple regex-based HTML parsing (no external dependencies)
function extractMetaContent(html: string, name: string): string | undefined {
  // Match both name="..." and property="..."
  const patterns = [
    new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]+content=["']([^"']*)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']*?)["'][^>]+(?:name|property)=["']${name}["']`, 'i'),
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match) return decodeHtmlEntities(match[1]);
  }
  return undefined;
}

function extractTitle(html: string): string | undefined {
  const match = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return match ? decodeHtmlEntities(match[1].trim()) : undefined;
}

function extractCanonical(html: string): string | undefined {
  const match = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']*)["']/i);
  if (match) return match[1];

  const match2 = html.match(/<link[^>]+href=["']([^"']*)["'][^>]+rel=["']canonical["']/i);
  return match2 ? match2[1] : undefined;
}

function extractViewport(html: string): string | undefined {
  return extractMetaContent(html, 'viewport');
}

function extractHeadings(html: string, level: number): string[] {
  const regex = new RegExp(`<h${level}[^>]*>([\\s\\S]*?)</h${level}>`, 'gi');
  const headings: string[] = [];
  let match;
  while ((match = regex.exec(html)) !== null) {
    const text = stripHtml(match[1]).trim();
    if (text) headings.push(text);
  }
  return headings;
}

function extractImages(html: string): ImageData[] {
  const regex = /<img[^>]+>/gi;
  const images: ImageData[] = [];
  let match;

  while ((match = regex.exec(html)) !== null) {
    const imgTag = match[0];

    // Extract src
    const srcMatch = imgTag.match(/src=["']([^"']+)["']/i);
    if (!srcMatch) continue;

    // Extract alt
    const altMatch = imgTag.match(/alt=["']([^"']*)["']/i);

    // Extract dimensions
    const widthMatch = imgTag.match(/width=["']?(\d+)/i);
    const heightMatch = imgTag.match(/height=["']?(\d+)/i);

    // Check for lazy loading
    const hasLazyLoading = /loading=["']lazy["']/i.test(imgTag) ||
                          /data-src/i.test(imgTag) ||
                          /data-lazy/i.test(imgTag);

    images.push({
      src: srcMatch[1],
      alt: altMatch ? decodeHtmlEntities(altMatch[1]) : undefined,
      width: widthMatch ? parseInt(widthMatch[1], 10) : undefined,
      height: heightMatch ? parseInt(heightMatch[1], 10) : undefined,
      hasLazyLoading,
    });
  }

  return images;
}

function extractLinks(html: string, baseUrl: string): { internal: { url: string; anchor: string; rel?: string }[]; external: { url: string; anchor: string; rel?: string }[] } {
  const regex = /<a[^>]+href=["']([^"'#]+)["'][^>]*>([^<]*(?:<[^/a][^>]*>[^<]*)*)<\/a>/gi;
  const internal: { url: string; anchor: string; rel?: string }[] = [];
  const external: { url: string; anchor: string; rel?: string }[] = [];

  let match;
  const baseHost = new URL(baseUrl).host;

  while ((match = regex.exec(html)) !== null) {
    let href = match[1].trim();
    const anchor = stripHtml(match[2]).trim();

    // Extract rel attribute
    const relMatch = match[0].match(/rel=["']([^"']+)["']/i);
    const rel = relMatch ? relMatch[1] : undefined;

    // Skip javascript:, mailto:, tel:, etc.
    if (/^(javascript|mailto|tel|ftp|file):/i.test(href)) continue;

    // Resolve relative URLs
    try {
      if (!href.startsWith('http://') && !href.startsWith('https://')) {
        href = new URL(href, baseUrl).href;
      }

      const linkHost = new URL(href).host;

      if (linkHost === baseHost) {
        internal.push({ url: href, anchor, rel });
      } else {
        external.push({ url: href, anchor, rel });
      }
    } catch {
      // Skip invalid URLs
    }
  }

  return { internal, external };
}

function extractSchemaMarkup(html: string): { found: boolean; types: string[]; data: unknown[] } {
  const schemas: unknown[] = [];
  const types: string[] = [];

  // Extract JSON-LD
  const jsonLdRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = jsonLdRegex.exec(html)) !== null) {
    try {
      const data = JSON.parse(match[1]);
      schemas.push(data);
      if (data['@type']) {
        types.push(Array.isArray(data['@type']) ? data['@type'].join(', ') : data['@type']);
      }
    } catch {
      // Invalid JSON-LD
    }
  }

  // Detect microdata
  const hasMicrodata = /itemscope/i.test(html);
  if (hasMicrodata) {
    const itemtypeMatch = html.match(/itemtype=["']([^"']+)["']/gi);
    if (itemtypeMatch) {
      itemtypeMatch.forEach(m => {
        const typeMatch = m.match(/itemtype=["']([^"']+)["']/i);
        if (typeMatch) {
          const typeName = typeMatch[1].split('/').pop();
          if (typeName && !types.includes(typeName)) {
            types.push(typeName);
          }
        }
      });
    }
  }

  return {
    found: schemas.length > 0 || hasMicrodata,
    types,
    data: schemas,
  };
}

function extractTextContent(html: string): string {
  // Remove scripts and styles
  let text = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/gi, '')
    .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, ' ');

  // Get main content if available
  const mainMatch = text.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const articleMatch = text.match(/<article[^>]*>([\s\S]*?)<\/article>/i);

  if (mainMatch) {
    text = mainMatch[1];
  } else if (articleMatch) {
    text = articleMatch[1];
  }

  return stripHtml(text);
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(word => word.length > 0).length;
}

// Flesch-Kincaid readability score
function calculateReadability(text: string): number {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0).length || 1;
  const words = text.split(/\s+/).filter(w => w.length > 0);
  const wordCount = words.length || 1;

  // Count syllables (simplified approximation)
  let syllables = 0;
  for (const word of words) {
    syllables += countSyllables(word.toLowerCase());
  }

  // Flesch Reading Ease score
  const score = 206.835 - (1.015 * (wordCount / sentences)) - (84.6 * (syllables / wordCount));
  return Math.max(0, Math.min(100, Math.round(score)));
}

function countSyllables(word: string): number {
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '');
  word = word.replace(/^y/, '');
  const matches = word.match(/[aeiouy]{1,2}/g);
  return matches ? matches.length : 1;
}

export async function fetchPage(url: string, userAgent: string, timeout: number = 30000): Promise<{ html: string; status: number; loadTime: number; size: number }> {
  const startTime = Date.now();

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': userAgent,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
      signal: controller.signal,
      redirect: 'follow',
    });

    clearTimeout(timeoutId);
    const html = await response.text();
    const loadTime = Date.now() - startTime;

    return {
      html,
      status: response.status,
      loadTime,
      size: new TextEncoder().encode(html).length,
    };
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

export function parseHtml(html: string, url: string): Omit<PageAnalysisResult, 'url' | 'httpStatus' | 'loadTimeMs' | 'contentSize' | 'html'> {
  const baseUrl = new URL(url).origin;
  const textContent = extractTextContent(html);
  const links = extractLinks(html, baseUrl);
  const images = extractImages(html);
  const schema = extractSchemaMarkup(html);

  return {
    meta: {
      title: extractTitle(html),
      description: extractMetaContent(html, 'description'),
      canonical: extractCanonical(html),
      robots: extractMetaContent(html, 'robots'),
      viewport: extractViewport(html),
    },
    openGraph: {
      title: extractMetaContent(html, 'og:title'),
      description: extractMetaContent(html, 'og:description'),
      image: extractMetaContent(html, 'og:image'),
      type: extractMetaContent(html, 'og:type'),
    },
    twitterCard: {
      card: extractMetaContent(html, 'twitter:card'),
      title: extractMetaContent(html, 'twitter:title'),
      description: extractMetaContent(html, 'twitter:description'),
      image: extractMetaContent(html, 'twitter:image'),
    },
    headings: {
      h1: extractHeadings(html, 1),
      h2: extractHeadings(html, 2),
      h3: extractHeadings(html, 3),
      h4: extractHeadings(html, 4),
      h5: extractHeadings(html, 5),
      h6: extractHeadings(html, 6),
    },
    content: {
      text: textContent,
      wordCount: countWords(textContent),
      readabilityScore: calculateReadability(textContent),
    },
    images,
    schema,
    links,
  };
}

export function analyzePage(url: string, html: string, status: number, loadTime: number, size: number): PageAnalysisResult {
  const parsed = parseHtml(html, url);

  return {
    url,
    httpStatus: status,
    loadTimeMs: loadTime,
    contentSize: size,
    html,
    ...parsed,
  };
}
