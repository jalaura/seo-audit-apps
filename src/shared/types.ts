// SEO Audit Application Types

// Project status types
export type ProjectStatus = 'pending' | 'crawling' | 'analyzing' | 'completed' | 'failed';
export type CrawlStatus = 'pending' | 'running' | 'paused' | 'completed' | 'failed';
export type PageStatus = 'pending' | 'crawling' | 'analyzed' | 'failed';

// Crawl settings
export interface CrawlSettings {
  concurrency: number;
  userAgent: string;
  maxPages: number;
  respectRobotsTxt: boolean;
  crawlDelay: number;
  timeout: number;
  followRedirects: boolean;
  maxRedirects: number;
}

// SEO Project
export interface SEOProject {
  id: string;
  name: string;
  sitemapUrl: string;
  baseUrl: string;
  status: ProjectStatus;
  settings: CrawlSettings;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

// Crawl job
export interface CrawlJob {
  id: string;
  projectId: string;
  totalUrls: number;
  crawledUrls: number;
  analyzedUrls: number;
  failedUrls: number;
  status: CrawlStatus;
  errorMessage?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

// SEO Issue severity
export type IssueSeverity = 'critical' | 'warning' | 'info';

// SEO Issue
export interface SEOIssue {
  type: string;
  severity: IssueSeverity;
  message: string;
  recommendation?: string;
}

// Image data
export interface ImageData {
  src: string;
  alt?: string;
  width?: number;
  height?: number;
  hasLazyLoading: boolean;
  fileSize?: number;
}

// Keyword data
export interface KeywordData {
  keyword: string;
  count: number;
  density: number;
  inTitle: boolean;
  inH1: boolean;
  inDescription: boolean;
}

// SEO Page analysis result
export interface SEOPage {
  id: string;
  projectId: string;
  url: string;
  status: PageStatus;
  httpStatus?: number;
  loadTimeMs?: number;
  contentSize?: number;

  // Meta tags
  title?: string;
  titleLength?: number;
  metaDescription?: string;
  metaDescriptionLength?: number;
  canonicalUrl?: string;
  robotsMeta?: string;

  // Open Graph
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  ogType?: string;

  // Twitter Cards
  twitterCard?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  twitterImage?: string;

  // Content analysis
  h1Count: number;
  h1Text: string[];
  h2Count: number;
  h3Count: number;
  wordCount: number;
  readabilityScore?: number;

  // Images
  totalImages: number;
  imagesWithoutAlt: number;
  imagesData?: ImageData[];

  // Schema
  hasSchema: boolean;
  schemaTypes?: string[];

  // Mobile
  hasViewport: boolean;
  viewportContent?: string;

  // Keywords
  keywords?: KeywordData[];
  keywordDensity?: Record<string, number>;

  // SEO Score
  seoScore: number;
  issues: SEOIssue[];
  warnings: SEOIssue[];

  // Sitemap data
  lastmod?: string;
  priority?: number;
  changefreq?: string;

  createdAt: string;
  updatedAt: string;
}

// Internal link
export interface InternalLink {
  id: string;
  projectId: string;
  sourcePageId: string;
  targetUrl: string;
  targetPageId?: string;
  anchorText?: string;
  isNofollow: boolean;
  linkPosition?: 'header' | 'content' | 'footer' | 'sidebar' | 'nav';
  createdAt: string;
}

// External link
export interface ExternalLink {
  id: string;
  projectId: string;
  sourcePageId: string;
  targetUrl: string;
  anchorText?: string;
  isNofollow: boolean;
  isSponsored: boolean;
  isUgc: boolean;
  httpStatus?: number;
  createdAt: string;
}

// Cannibalization pair
export interface CannibalizationPair {
  id: string;
  projectId: string;
  pageId1: string;
  pageId2: string;
  page1?: SEOPage;
  page2?: SEOPage;
  similarityScore: number;
  sharedKeywords: string[];
  recommendation?: string;
  createdAt: string;
}

// Audit snapshot
export interface AuditSnapshot {
  id: string;
  projectId: string;
  snapshotData: AuditSnapshotData;
  createdAt: string;
}

export interface AuditSnapshotData {
  totalPages: number;
  avgSeoScore: number;
  totalIssues: number;
  totalWarnings: number;
  pagesWithIssues: number;
  cannibalizationPairs: number;
  orphanPages: number;
  avgLoadTime: number;
}

// Dashboard metrics
export interface DashboardMetrics {
  totalPages: number;
  analyzedPages: number;
  avgSeoScore: number;

  // Issues breakdown
  criticalIssues: number;
  warnings: number;
  infos: number;

  // Content metrics
  avgWordCount: number;
  avgLoadTime: number;

  // Link metrics
  totalInternalLinks: number;
  totalExternalLinks: number;
  orphanPages: number;
  pagesWithNofollowLinks: number;

  // Cannibalization
  cannibalizationPairs: number;

  // Score distribution
  scoreDistribution: {
    excellent: number; // 90-100
    good: number;      // 70-89
    average: number;   // 50-69
    poor: number;      // 0-49
  };

  // Common issues
  commonIssues: { type: string; count: number }[];
}

// Link graph data for visualization
export interface LinkGraphNode {
  id: string;
  url: string;
  title?: string;
  seoScore: number;
  incomingLinks: number;
  outgoingLinks: number;
}

export interface LinkGraphEdge {
  source: string;
  target: string;
  anchorText?: string;
}

export interface LinkGraph {
  nodes: LinkGraphNode[];
  edges: LinkGraphEdge[];
}

// API Request/Response types
export interface CreateProjectRequest {
  name: string;
  sitemapUrl: string;
  settings?: Partial<CrawlSettings>;
}

export interface ProjectListResponse {
  projects: SEOProject[];
  total: number;
}

export interface PageListResponse {
  pages: SEOPage[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CrawlProgressResponse {
  job: CrawlJob;
  recentPages: SEOPage[];
  progress: number;
}

// Filter options
export interface PageFilters {
  status?: PageStatus;
  minScore?: number;
  maxScore?: number;
  hasIssues?: boolean;
  hasWarnings?: boolean;
  search?: string;
  sortBy?: 'seoScore' | 'url' | 'loadTime' | 'wordCount' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

// Export format types
export type ExportFormat = 'json' | 'csv' | 'pdf';

export interface ExportOptions {
  format: ExportFormat;
  includePages?: boolean;
  includeCannibalization?: boolean;
  includeLinks?: boolean;
  includeMetrics?: boolean;
}

// WebSocket message types
export type WSMessageType =
  | 'crawl_started'
  | 'page_crawled'
  | 'page_analyzed'
  | 'crawl_progress'
  | 'crawl_completed'
  | 'crawl_failed'
  | 'error';

export interface WSMessage {
  type: WSMessageType;
  projectId: string;
  data: unknown;
  timestamp: string;
}

// Sitemap entry from parsing
export interface SitemapEntry {
  loc: string;
  lastmod?: string;
  priority?: number;
  changefreq?: string;
}

// Raw HTML analysis result (before saving to DB)
export interface PageAnalysisResult {
  url: string;
  httpStatus: number;
  loadTimeMs: number;
  contentSize: number;
  html: string;

  // Extracted data
  meta: {
    title?: string;
    description?: string;
    canonical?: string;
    robots?: string;
    viewport?: string;
  };

  openGraph: {
    title?: string;
    description?: string;
    image?: string;
    type?: string;
  };

  twitterCard: {
    card?: string;
    title?: string;
    description?: string;
    image?: string;
  };

  headings: {
    h1: string[];
    h2: string[];
    h3: string[];
    h4: string[];
    h5: string[];
    h6: string[];
  };

  content: {
    text: string;
    wordCount: number;
    readabilityScore: number;
  };

  images: ImageData[];

  schema: {
    found: boolean;
    types: string[];
    data: unknown[];
  };

  links: {
    internal: { url: string; anchor: string; rel?: string }[];
    external: { url: string; anchor: string; rel?: string }[];
  };
}

// Default crawl settings
export const DEFAULT_CRAWL_SETTINGS: CrawlSettings = {
  concurrency: 3,
  userAgent: 'SEO-Audit-Bot/1.0',
  maxPages: 500,
  respectRobotsTxt: true,
  crawlDelay: 100,
  timeout: 30000,
  followRedirects: true,
  maxRedirects: 5,
};

// SEO score thresholds
export const SEO_SCORE_THRESHOLDS = {
  excellent: 90,
  good: 70,
  average: 50,
  poor: 0,
};

// Issue types and their descriptions
export const ISSUE_TYPES = {
  MISSING_TITLE: 'Missing page title',
  TITLE_TOO_SHORT: 'Page title is too short',
  TITLE_TOO_LONG: 'Page title is too long',
  MISSING_DESCRIPTION: 'Missing meta description',
  DESCRIPTION_TOO_SHORT: 'Meta description is too short',
  DESCRIPTION_TOO_LONG: 'Meta description is too long',
  MISSING_H1: 'Missing H1 heading',
  MULTIPLE_H1: 'Multiple H1 headings',
  MISSING_CANONICAL: 'Missing canonical URL',
  MISSING_VIEWPORT: 'Missing viewport meta tag',
  MISSING_OG_TAGS: 'Missing Open Graph tags',
  MISSING_TWITTER_CARDS: 'Missing Twitter Card tags',
  LOW_WORD_COUNT: 'Low word count',
  IMAGES_WITHOUT_ALT: 'Images without alt text',
  SLOW_LOAD_TIME: 'Slow page load time',
  NO_SCHEMA_MARKUP: 'No schema markup detected',
  NOINDEX_TAG: 'Page has noindex tag',
  BROKEN_LINKS: 'Broken internal links detected',
} as const;

// API Response types
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
