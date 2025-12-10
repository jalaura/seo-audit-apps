// SEO Analyzer Service
import type { PageAnalysisResult, SEOIssue, KeywordData, SEOPage } from '@/shared/types';
import { ISSUE_TYPES } from '@/shared/types';

interface AnalysisConfig {
  titleMinLength: number;
  titleMaxLength: number;
  descriptionMinLength: number;
  descriptionMaxLength: number;
  minWordCount: number;
  maxLoadTime: number;
  keywordLimit: number;
}

const DEFAULT_CONFIG: AnalysisConfig = {
  titleMinLength: 30,
  titleMaxLength: 60,
  descriptionMinLength: 120,
  descriptionMaxLength: 160,
  minWordCount: 300,
  maxLoadTime: 3000,
  keywordLimit: 20,
};

export function analyzeMetaTags(analysis: PageAnalysisResult, config = DEFAULT_CONFIG): SEOIssue[] {
  const issues: SEOIssue[] = [];

  // Title checks
  if (!analysis.meta.title) {
    issues.push({
      type: 'MISSING_TITLE',
      severity: 'critical',
      message: ISSUE_TYPES.MISSING_TITLE,
      recommendation: 'Add a unique, descriptive title tag between 30-60 characters.',
    });
  } else {
    const titleLength = analysis.meta.title.length;
    if (titleLength < config.titleMinLength) {
      issues.push({
        type: 'TITLE_TOO_SHORT',
        severity: 'warning',
        message: `${ISSUE_TYPES.TITLE_TOO_SHORT} (${titleLength} chars)`,
        recommendation: `Increase title length to at least ${config.titleMinLength} characters.`,
      });
    } else if (titleLength > config.titleMaxLength) {
      issues.push({
        type: 'TITLE_TOO_LONG',
        severity: 'warning',
        message: `${ISSUE_TYPES.TITLE_TOO_LONG} (${titleLength} chars)`,
        recommendation: `Reduce title length to maximum ${config.titleMaxLength} characters.`,
      });
    }
  }

  // Description checks
  if (!analysis.meta.description) {
    issues.push({
      type: 'MISSING_DESCRIPTION',
      severity: 'critical',
      message: ISSUE_TYPES.MISSING_DESCRIPTION,
      recommendation: 'Add a compelling meta description between 120-160 characters.',
    });
  } else {
    const descLength = analysis.meta.description.length;
    if (descLength < config.descriptionMinLength) {
      issues.push({
        type: 'DESCRIPTION_TOO_SHORT',
        severity: 'warning',
        message: `${ISSUE_TYPES.DESCRIPTION_TOO_SHORT} (${descLength} chars)`,
        recommendation: `Increase description length to at least ${config.descriptionMinLength} characters.`,
      });
    } else if (descLength > config.descriptionMaxLength) {
      issues.push({
        type: 'DESCRIPTION_TOO_LONG',
        severity: 'warning',
        message: `${ISSUE_TYPES.DESCRIPTION_TOO_LONG} (${descLength} chars)`,
        recommendation: `Reduce description length to maximum ${config.descriptionMaxLength} characters.`,
      });
    }
  }

  // Canonical check
  if (!analysis.meta.canonical) {
    issues.push({
      type: 'MISSING_CANONICAL',
      severity: 'warning',
      message: ISSUE_TYPES.MISSING_CANONICAL,
      recommendation: 'Add a canonical URL to prevent duplicate content issues.',
    });
  }

  // Viewport check
  if (!analysis.meta.viewport) {
    issues.push({
      type: 'MISSING_VIEWPORT',
      severity: 'critical',
      message: ISSUE_TYPES.MISSING_VIEWPORT,
      recommendation: 'Add viewport meta tag for mobile responsiveness.',
    });
  }

  // Robots check
  if (analysis.meta.robots?.toLowerCase().includes('noindex')) {
    issues.push({
      type: 'NOINDEX_TAG',
      severity: 'info',
      message: ISSUE_TYPES.NOINDEX_TAG,
      recommendation: 'This page is set to noindex and will not appear in search results.',
    });
  }

  return issues;
}

export function analyzeOpenGraph(analysis: PageAnalysisResult): SEOIssue[] {
  const issues: SEOIssue[] = [];

  if (!analysis.openGraph.title || !analysis.openGraph.description || !analysis.openGraph.image) {
    issues.push({
      type: 'MISSING_OG_TAGS',
      severity: 'warning',
      message: ISSUE_TYPES.MISSING_OG_TAGS,
      recommendation: 'Add Open Graph tags (og:title, og:description, og:image) for better social sharing.',
    });
  }

  return issues;
}

export function analyzeTwitterCards(analysis: PageAnalysisResult): SEOIssue[] {
  const issues: SEOIssue[] = [];

  if (!analysis.twitterCard.card && !analysis.twitterCard.title) {
    issues.push({
      type: 'MISSING_TWITTER_CARDS',
      severity: 'info',
      message: ISSUE_TYPES.MISSING_TWITTER_CARDS,
      recommendation: 'Add Twitter Card tags for better Twitter/X sharing.',
    });
  }

  return issues;
}

export function analyzeHeadings(analysis: PageAnalysisResult): SEOIssue[] {
  const issues: SEOIssue[] = [];

  if (analysis.headings.h1.length === 0) {
    issues.push({
      type: 'MISSING_H1',
      severity: 'critical',
      message: ISSUE_TYPES.MISSING_H1,
      recommendation: 'Add a single H1 heading that describes the page content.',
    });
  } else if (analysis.headings.h1.length > 1) {
    issues.push({
      type: 'MULTIPLE_H1',
      severity: 'warning',
      message: `${ISSUE_TYPES.MULTIPLE_H1} (${analysis.headings.h1.length} found)`,
      recommendation: 'Use only one H1 heading per page for better SEO.',
    });
  }

  return issues;
}

export function analyzeContent(analysis: PageAnalysisResult, config = DEFAULT_CONFIG): SEOIssue[] {
  const issues: SEOIssue[] = [];

  if (analysis.content.wordCount < config.minWordCount) {
    issues.push({
      type: 'LOW_WORD_COUNT',
      severity: 'warning',
      message: `${ISSUE_TYPES.LOW_WORD_COUNT} (${analysis.content.wordCount} words)`,
      recommendation: `Add more content. Aim for at least ${config.minWordCount} words.`,
    });
  }

  return issues;
}

export function analyzeImages(analysis: PageAnalysisResult): SEOIssue[] {
  const issues: SEOIssue[] = [];

  const imagesWithoutAlt = analysis.images.filter(img => !img.alt || img.alt.trim() === '');

  if (imagesWithoutAlt.length > 0) {
    issues.push({
      type: 'IMAGES_WITHOUT_ALT',
      severity: 'warning',
      message: `${ISSUE_TYPES.IMAGES_WITHOUT_ALT} (${imagesWithoutAlt.length} of ${analysis.images.length})`,
      recommendation: 'Add descriptive alt text to all images for accessibility and SEO.',
    });
  }

  return issues;
}

export function analyzePerformance(analysis: PageAnalysisResult, config = DEFAULT_CONFIG): SEOIssue[] {
  const issues: SEOIssue[] = [];

  if (analysis.loadTimeMs > config.maxLoadTime) {
    issues.push({
      type: 'SLOW_LOAD_TIME',
      severity: 'warning',
      message: `${ISSUE_TYPES.SLOW_LOAD_TIME} (${(analysis.loadTimeMs / 1000).toFixed(2)}s)`,
      recommendation: `Optimize page load time. Current: ${(analysis.loadTimeMs / 1000).toFixed(2)}s, Target: <${config.maxLoadTime / 1000}s.`,
    });
  }

  return issues;
}

export function analyzeSchemaMarkup(analysis: PageAnalysisResult): SEOIssue[] {
  const issues: SEOIssue[] = [];

  if (!analysis.schema.found) {
    issues.push({
      type: 'NO_SCHEMA_MARKUP',
      severity: 'info',
      message: ISSUE_TYPES.NO_SCHEMA_MARKUP,
      recommendation: 'Add structured data (JSON-LD) to help search engines understand your content.',
    });
  }

  return issues;
}

export function extractKeywords(analysis: PageAnalysisResult, limit = 20): KeywordData[] {
  const text = [
    analysis.meta.title || '',
    analysis.meta.description || '',
    ...analysis.headings.h1,
    ...analysis.headings.h2,
    analysis.content.text,
  ].join(' ').toLowerCase();

  // Tokenize and count words
  const words = text
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 2);

  const wordCount = new Map<string, number>();
  const stopWords = new Set([
    'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had',
    'her', 'was', 'one', 'our', 'out', 'has', 'have', 'been', 'will', 'your',
    'from', 'they', 'this', 'that', 'with', 'what', 'which', 'their', 'there',
    'would', 'about', 'when', 'make', 'like', 'just', 'over', 'such', 'into',
    'also', 'more', 'some', 'than', 'them', 'then', 'only', 'come', 'its',
    'may', 'way', 'could', 'each', 'other', 'very', 'much', 'most', 'these',
  ]);

  for (const word of words) {
    if (!stopWords.has(word)) {
      wordCount.set(word, (wordCount.get(word) || 0) + 1);
    }
  }

  // Sort by frequency
  const sorted = Array.from(wordCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);

  const totalWords = words.length;
  const title = (analysis.meta.title || '').toLowerCase();
  const h1Text = analysis.headings.h1.join(' ').toLowerCase();
  const description = (analysis.meta.description || '').toLowerCase();

  return sorted.map(([keyword, count]) => ({
    keyword,
    count,
    density: totalWords > 0 ? (count / totalWords) * 100 : 0,
    inTitle: title.includes(keyword),
    inH1: h1Text.includes(keyword),
    inDescription: description.includes(keyword),
  }));
}

export function calculateSEOScore(issues: SEOIssue[], analysis: PageAnalysisResult): number {
  let score = 100;

  // Deduct points for issues
  for (const issue of issues) {
    switch (issue.severity) {
      case 'critical':
        score -= 15;
        break;
      case 'warning':
        score -= 5;
        break;
      case 'info':
        score -= 1;
        break;
    }
  }

  // Bonus points for good practices
  if (analysis.meta.title && analysis.meta.title.length >= 30 && analysis.meta.title.length <= 60) {
    score += 5;
  }

  if (analysis.meta.description && analysis.meta.description.length >= 120 && analysis.meta.description.length <= 160) {
    score += 5;
  }

  if (analysis.headings.h1.length === 1) {
    score += 3;
  }

  if (analysis.content.wordCount >= 500) {
    score += 3;
  }

  if (analysis.schema.found) {
    score += 5;
  }

  if (analysis.images.every(img => img.alt && img.alt.trim() !== '')) {
    score += 3;
  }

  if (analysis.loadTimeMs < 2000) {
    score += 3;
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}

export function performFullAnalysis(analysis: PageAnalysisResult): {
  issues: SEOIssue[];
  warnings: SEOIssue[];
  infos: SEOIssue[];
  keywords: KeywordData[];
  seoScore: number;
} {
  const allIssues: SEOIssue[] = [
    ...analyzeMetaTags(analysis),
    ...analyzeOpenGraph(analysis),
    ...analyzeTwitterCards(analysis),
    ...analyzeHeadings(analysis),
    ...analyzeContent(analysis),
    ...analyzeImages(analysis),
    ...analyzePerformance(analysis),
    ...analyzeSchemaMarkup(analysis),
  ];

  const issues = allIssues.filter(i => i.severity === 'critical');
  const warnings = allIssues.filter(i => i.severity === 'warning');
  const infos = allIssues.filter(i => i.severity === 'info');

  const keywords = extractKeywords(analysis);
  const seoScore = calculateSEOScore(allIssues, analysis);

  return { issues, warnings, infos, keywords, seoScore };
}

export function convertToSEOPage(
  id: string,
  projectId: string,
  analysis: PageAnalysisResult,
  sitemapData?: { lastmod?: string; priority?: number; changefreq?: string }
): Omit<SEOPage, 'createdAt' | 'updatedAt'> {
  const { issues, warnings, keywords, seoScore } = performFullAnalysis(analysis);

  return {
    id,
    projectId,
    url: analysis.url,
    status: 'analyzed',
    httpStatus: analysis.httpStatus,
    loadTimeMs: analysis.loadTimeMs,
    contentSize: analysis.contentSize,

    title: analysis.meta.title,
    titleLength: analysis.meta.title?.length,
    metaDescription: analysis.meta.description,
    metaDescriptionLength: analysis.meta.description?.length,
    canonicalUrl: analysis.meta.canonical,
    robotsMeta: analysis.meta.robots,

    ogTitle: analysis.openGraph.title,
    ogDescription: analysis.openGraph.description,
    ogImage: analysis.openGraph.image,
    ogType: analysis.openGraph.type,

    twitterCard: analysis.twitterCard.card,
    twitterTitle: analysis.twitterCard.title,
    twitterDescription: analysis.twitterCard.description,
    twitterImage: analysis.twitterCard.image,

    h1Count: analysis.headings.h1.length,
    h1Text: analysis.headings.h1,
    h2Count: analysis.headings.h2.length,
    h3Count: analysis.headings.h3.length,
    wordCount: analysis.content.wordCount,
    readabilityScore: analysis.content.readabilityScore,

    totalImages: analysis.images.length,
    imagesWithoutAlt: analysis.images.filter(img => !img.alt).length,
    imagesData: analysis.images,

    hasSchema: analysis.schema.found,
    schemaTypes: analysis.schema.types,

    hasViewport: !!analysis.meta.viewport,
    viewportContent: analysis.meta.viewport,

    keywords,
    keywordDensity: keywords.reduce((acc, k) => ({ ...acc, [k.keyword]: k.density }), {}),

    seoScore,
    issues,
    warnings,

    lastmod: sitemapData?.lastmod,
    priority: sitemapData?.priority,
    changefreq: sitemapData?.changefreq,
  };
}
