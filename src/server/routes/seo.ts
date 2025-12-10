// SEO Audit API Routes
import { Hono } from 'hono';
import type { Context } from 'hono';
import { z } from 'zod';
import type {
  SEOProject,
  SEOPage,
  CrawlJob,
  CannibalizationPair,
  DashboardMetrics,
  LinkGraph,
  CreateProjectRequest,
  PageFilters,
  ExportOptions,
  InternalLink,
  ExternalLink,
  DEFAULT_CRAWL_SETTINGS,
} from '@/shared/types';
import { isValidSitemapUrl, extractBaseUrl } from '../services/sitemap';
import { initializeCrawl, startCrawl, getCrawlState, getCrawlResults, pauseCrawl, resumeCrawl, cancelCrawl, cleanupCrawl, runCannibalizationDetection } from '../services/crawlerQueue';
import { generateSimilarityMatrix, identifyKeywordClusters } from '../services/cannibalization';

type Env = {
  DB: D1Database;
  FILES_BUCKET: R2Bucket;
};

const seo = new Hono<{ Bindings: Env }>();

// Helper to generate IDs
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

// Validation schemas
const createProjectSchema = z.object({
  name: z.string().min(1).max(100),
  sitemapUrl: z.string().url(),
  settings: z.object({
    concurrency: z.number().min(1).max(10).optional(),
    userAgent: z.string().optional(),
    maxPages: z.number().min(1).max(5000).optional(),
    respectRobotsTxt: z.boolean().optional(),
    crawlDelay: z.number().min(0).max(5000).optional(),
    timeout: z.number().min(1000).max(60000).optional(),
    followRedirects: z.boolean().optional(),
    maxRedirects: z.number().min(0).max(10).optional(),
  }).optional(),
});

// =====================
// Project Endpoints
// =====================

// List all projects
seo.get('/projects', async (c: Context<{ Bindings: Env }>) => {
  try {
    const result = await c.env.DB.prepare(`
      SELECT * FROM seo_projects ORDER BY created_at DESC
    `).all();

    const projects: SEOProject[] = (result.results || []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      name: row.name as string,
      sitemapUrl: row.sitemap_url as string,
      baseUrl: row.base_url as string,
      status: row.status as SEOProject['status'],
      settings: JSON.parse((row.settings as string) || '{}'),
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
      completedAt: row.completed_at as string | undefined,
    }));

    return c.json({ success: true, data: { projects, total: projects.length } });
  } catch (error) {
    console.error('Error fetching projects:', error);
    return c.json({ success: false, error: 'Failed to fetch projects' }, 500);
  }
});

// Create a new project
seo.post('/projects', async (c: Context<{ Bindings: Env }>) => {
  try {
    const body = await c.req.json();
    const validated = createProjectSchema.parse(body);

    if (!isValidSitemapUrl(validated.sitemapUrl)) {
      return c.json({ success: false, error: 'Invalid sitemap URL' }, 400);
    }

    const projectId = generateId();
    const baseUrl = extractBaseUrl(validated.sitemapUrl);
    const settings = {
      concurrency: 3,
      userAgent: 'SEO-Audit-Bot/1.0',
      maxPages: 500,
      respectRobotsTxt: true,
      crawlDelay: 100,
      timeout: 30000,
      followRedirects: true,
      maxRedirects: 5,
      ...validated.settings,
    };

    await c.env.DB.prepare(`
      INSERT INTO seo_projects (id, name, sitemap_url, base_url, status, settings, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'pending', ?, datetime('now'), datetime('now'))
    `).bind(
      projectId,
      validated.name,
      validated.sitemapUrl,
      baseUrl,
      JSON.stringify(settings)
    ).run();

    const project: SEOProject = {
      id: projectId,
      name: validated.name,
      sitemapUrl: validated.sitemapUrl,
      baseUrl,
      status: 'pending',
      settings,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    return c.json({ success: true, data: project }, 201);
  } catch (error) {
    console.error('Error creating project:', error);
    if (error instanceof z.ZodError) {
      return c.json({ success: false, error: 'Validation error', details: error.errors }, 400);
    }
    return c.json({ success: false, error: 'Failed to create project' }, 500);
  }
});

// Get project details
seo.get('/projects/:id', async (c: Context<{ Bindings: Env }>) => {
  try {
    const id = c.req.param('id');

    const result = await c.env.DB.prepare(`
      SELECT * FROM seo_projects WHERE id = ?
    `).bind(id).first();

    if (!result) {
      return c.json({ success: false, error: 'Project not found' }, 404);
    }

    const project: SEOProject = {
      id: result.id as string,
      name: result.name as string,
      sitemapUrl: result.sitemap_url as string,
      baseUrl: result.base_url as string,
      status: result.status as SEOProject['status'],
      settings: JSON.parse((result.settings as string) || '{}'),
      createdAt: result.created_at as string,
      updatedAt: result.updated_at as string,
      completedAt: result.completed_at as string | undefined,
    };

    return c.json({ success: true, data: project });
  } catch (error) {
    console.error('Error fetching project:', error);
    return c.json({ success: false, error: 'Failed to fetch project' }, 500);
  }
});

// Delete project
seo.delete('/projects/:id', async (c: Context<{ Bindings: Env }>) => {
  try {
    const id = c.req.param('id');

    await c.env.DB.prepare('DELETE FROM seo_projects WHERE id = ?').bind(id).run();
    cleanupCrawl(id);

    return c.json({ success: true, message: 'Project deleted' });
  } catch (error) {
    console.error('Error deleting project:', error);
    return c.json({ success: false, error: 'Failed to delete project' }, 500);
  }
});

// =====================
// Crawl Endpoints
// =====================

// Start crawl for a project
seo.post('/projects/:id/crawl', async (c: Context<{ Bindings: Env }>) => {
  try {
    const id = c.req.param('id');

    // Get project
    const projectResult = await c.env.DB.prepare(`
      SELECT * FROM seo_projects WHERE id = ?
    `).bind(id).first();

    if (!projectResult) {
      return c.json({ success: false, error: 'Project not found' }, 404);
    }

    const settings = JSON.parse((projectResult.settings as string) || '{}');

    // Update project status
    await c.env.DB.prepare(`
      UPDATE seo_projects SET status = 'crawling', updated_at = datetime('now') WHERE id = ?
    `).bind(id).run();

    // Initialize crawl
    const job = await initializeCrawl(id, projectResult.sitemap_url as string, settings);

    // Save job to database
    await c.env.DB.prepare(`
      INSERT INTO crawl_jobs (id, project_id, total_urls, crawled_urls, analyzed_urls, failed_urls, status, created_at)
      VALUES (?, ?, ?, 0, 0, 0, 'running', datetime('now'))
    `).bind(job.id, id, job.totalUrls).run();

    // Start crawl in background (non-blocking)
    startCrawl(id).then(async () => {
      // Save results to database when complete
      const results = getCrawlResults(id);
      if (results) {
        // Update job status
        await c.env.DB.prepare(`
          UPDATE crawl_jobs
          SET status = ?, crawled_urls = ?, analyzed_urls = ?, failed_urls = ?,
              completed_at = datetime('now')
          WHERE id = ?
        `).bind(
          results.job.status,
          results.job.crawledUrls,
          results.job.analyzedUrls,
          results.job.failedUrls,
          results.job.id
        ).run();

        // Save pages to database
        for (const page of results.pages) {
          await c.env.DB.prepare(`
            INSERT INTO seo_pages (
              id, project_id, url, status, http_status, load_time_ms, content_size,
              title, title_length, meta_description, meta_description_length,
              canonical_url, robots_meta, og_title, og_description, og_image, og_type,
              twitter_card, twitter_title, twitter_description, twitter_image,
              h1_count, h1_text, h2_count, h3_count, word_count, readability_score,
              total_images, images_without_alt, images_data, has_schema, schema_types,
              has_viewport, viewport_content, keywords, keyword_density,
              seo_score, issues, warnings, lastmod, priority, changefreq,
              created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
          `).bind(
            page.id,
            page.projectId,
            page.url,
            page.status,
            page.httpStatus ?? null,
            page.loadTimeMs ?? null,
            page.contentSize ?? null,
            page.title ?? null,
            page.titleLength ?? null,
            page.metaDescription ?? null,
            page.metaDescriptionLength ?? null,
            page.canonicalUrl ?? null,
            page.robotsMeta ?? null,
            page.ogTitle ?? null,
            page.ogDescription ?? null,
            page.ogImage ?? null,
            page.ogType ?? null,
            page.twitterCard ?? null,
            page.twitterTitle ?? null,
            page.twitterDescription ?? null,
            page.twitterImage ?? null,
            page.h1Count,
            JSON.stringify(page.h1Text),
            page.h2Count,
            page.h3Count,
            page.wordCount,
            page.readabilityScore ?? null,
            page.totalImages,
            page.imagesWithoutAlt,
            JSON.stringify(page.imagesData ?? []),
            page.hasSchema ? 1 : 0,
            JSON.stringify(page.schemaTypes ?? []),
            page.hasViewport ? 1 : 0,
            page.viewportContent ?? null,
            JSON.stringify(page.keywords ?? []),
            JSON.stringify(page.keywordDensity ?? {}),
            page.seoScore,
            JSON.stringify(page.issues),
            JSON.stringify(page.warnings),
            page.lastmod ?? null,
            page.priority ?? null,
            page.changefreq ?? null
          ).run();
        }

        // Run cannibalization detection and save results
        const cannibalizationPairs = runCannibalizationDetection(id);
        for (const pair of cannibalizationPairs) {
          const pairId = generateId();
          await c.env.DB.prepare(`
            INSERT INTO cannibalization_pairs (id, project_id, page_id_1, page_id_2, similarity_score, shared_keywords, recommendation, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
          `).bind(
            pairId,
            id,
            pair.pageId1,
            pair.pageId2,
            pair.similarityScore,
            JSON.stringify(pair.sharedKeywords),
            pair.recommendation ?? null
          ).run();
        }

        // Update project status
        await c.env.DB.prepare(`
          UPDATE seo_projects SET status = 'completed', completed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?
        `).bind(id).run();

        // Cleanup memory
        cleanupCrawl(id);
      }
    }).catch(async (error) => {
      console.error('Crawl failed:', error);
      await c.env.DB.prepare(`
        UPDATE seo_projects SET status = 'failed', updated_at = datetime('now') WHERE id = ?
      `).bind(id).run();
    });

    return c.json({ success: true, data: job });
  } catch (error) {
    console.error('Error starting crawl:', error);
    return c.json({ success: false, error: 'Failed to start crawl' }, 500);
  }
});

// Get crawl progress
seo.get('/projects/:id/crawl/progress', async (c: Context<{ Bindings: Env }>) => {
  try {
    const id = c.req.param('id');

    const state = getCrawlState(id);

    if (state) {
      // Real-time state from memory
      const progress = state.job.totalUrls > 0
        ? (state.job.analyzedUrls / state.job.totalUrls) * 100
        : 0;

      return c.json({
        success: true,
        data: {
          job: state.job,
          progress: Math.round(progress),
          recentPages: state.results.slice(-10),
          errors: state.errors.slice(-10),
        },
      });
    }

    // Fallback to database
    const jobResult = await c.env.DB.prepare(`
      SELECT * FROM crawl_jobs WHERE project_id = ? ORDER BY created_at DESC LIMIT 1
    `).bind(id).first();

    if (!jobResult) {
      return c.json({ success: false, error: 'No crawl job found' }, 404);
    }

    const job: CrawlJob = {
      id: jobResult.id as string,
      projectId: jobResult.project_id as string,
      totalUrls: jobResult.total_urls as number,
      crawledUrls: jobResult.crawled_urls as number,
      analyzedUrls: jobResult.analyzed_urls as number,
      failedUrls: jobResult.failed_urls as number,
      status: jobResult.status as CrawlJob['status'],
      errorMessage: jobResult.error_message as string | undefined,
      startedAt: jobResult.started_at as string | undefined,
      completedAt: jobResult.completed_at as string | undefined,
      createdAt: jobResult.created_at as string,
    };

    const progress = job.totalUrls > 0 ? (job.analyzedUrls / job.totalUrls) * 100 : 0;

    return c.json({
      success: true,
      data: { job, progress: Math.round(progress), recentPages: [], errors: [] },
    });
  } catch (error) {
    console.error('Error fetching crawl progress:', error);
    return c.json({ success: false, error: 'Failed to fetch crawl progress' }, 500);
  }
});

// Pause crawl
seo.post('/projects/:id/crawl/pause', async (c: Context<{ Bindings: Env }>) => {
  const id = c.req.param('id');
  const success = pauseCrawl(id);

  if (success) {
    return c.json({ success: true, message: 'Crawl paused' });
  }
  return c.json({ success: false, error: 'Unable to pause crawl' }, 400);
});

// Resume crawl
seo.post('/projects/:id/crawl/resume', async (c: Context<{ Bindings: Env }>) => {
  const id = c.req.param('id');
  const success = resumeCrawl(id);

  if (success) {
    return c.json({ success: true, message: 'Crawl resumed' });
  }
  return c.json({ success: false, error: 'Unable to resume crawl' }, 400);
});

// Cancel crawl
seo.post('/projects/:id/crawl/cancel', async (c: Context<{ Bindings: Env }>) => {
  const id = c.req.param('id');
  const success = cancelCrawl(id);

  if (success) {
    await c.env.DB.prepare(`
      UPDATE seo_projects SET status = 'failed', updated_at = datetime('now') WHERE id = ?
    `).bind(id).run();
    return c.json({ success: true, message: 'Crawl cancelled' });
  }
  return c.json({ success: false, error: 'Unable to cancel crawl' }, 400);
});

// =====================
// Pages Endpoints
// =====================

// Get pages for a project with filtering
seo.get('/projects/:id/pages', async (c: Context<{ Bindings: Env }>) => {
  try {
    const id = c.req.param('id');
    const { search, minScore, maxScore, hasIssues, sortBy, sortOrder, page, pageSize } = c.req.query();

    let query = 'SELECT * FROM seo_pages WHERE project_id = ?';
    const params: (string | number)[] = [id];

    // Apply filters
    if (search) {
      query += ' AND (url LIKE ? OR title LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    if (minScore) {
      query += ' AND seo_score >= ?';
      params.push(parseInt(minScore, 10));
    }

    if (maxScore) {
      query += ' AND seo_score <= ?';
      params.push(parseInt(maxScore, 10));
    }

    if (hasIssues === 'true') {
      query += ' AND issues != "[]"';
    }

    // Sorting
    const sortColumn = sortBy || 'seo_score';
    const order = sortOrder === 'asc' ? 'ASC' : 'DESC';
    const validColumns = ['seo_score', 'url', 'load_time_ms', 'word_count', 'updated_at'];
    const columnMap: Record<string, string> = {
      seoScore: 'seo_score',
      loadTime: 'load_time_ms',
      wordCount: 'word_count',
    };

    const dbColumn = columnMap[sortColumn] || sortColumn;
    if (validColumns.includes(dbColumn)) {
      query += ` ORDER BY ${dbColumn} ${order}`;
    } else {
      query += ' ORDER BY seo_score DESC';
    }

    // Pagination
    const limit = Math.min(parseInt(pageSize || '20', 10), 100);
    const offset = (parseInt(page || '1', 10) - 1) * limit;
    query += ' LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const result = await c.env.DB.prepare(query).bind(...params).all();

    // Get total count
    let countQuery = 'SELECT COUNT(*) as count FROM seo_pages WHERE project_id = ?';
    const countParams: (string | number)[] = [id];

    if (search) {
      countQuery += ' AND (url LIKE ? OR title LIKE ?)';
      countParams.push(`%${search}%`, `%${search}%`);
    }
    if (minScore) {
      countQuery += ' AND seo_score >= ?';
      countParams.push(parseInt(minScore, 10));
    }
    if (maxScore) {
      countQuery += ' AND seo_score <= ?';
      countParams.push(parseInt(maxScore, 10));
    }
    if (hasIssues === 'true') {
      countQuery += ' AND issues != "[]"';
    }

    const countResult = await c.env.DB.prepare(countQuery).bind(...countParams).first();
    const total = (countResult?.count as number) || 0;

    const pages: SEOPage[] = (result.results || []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      projectId: row.project_id as string,
      url: row.url as string,
      status: row.status as SEOPage['status'],
      httpStatus: row.http_status as number | undefined,
      loadTimeMs: row.load_time_ms as number | undefined,
      contentSize: row.content_size as number | undefined,
      title: row.title as string | undefined,
      titleLength: row.title_length as number | undefined,
      metaDescription: row.meta_description as string | undefined,
      metaDescriptionLength: row.meta_description_length as number | undefined,
      canonicalUrl: row.canonical_url as string | undefined,
      robotsMeta: row.robots_meta as string | undefined,
      ogTitle: row.og_title as string | undefined,
      ogDescription: row.og_description as string | undefined,
      ogImage: row.og_image as string | undefined,
      ogType: row.og_type as string | undefined,
      twitterCard: row.twitter_card as string | undefined,
      twitterTitle: row.twitter_title as string | undefined,
      twitterDescription: row.twitter_description as string | undefined,
      twitterImage: row.twitter_image as string | undefined,
      h1Count: row.h1_count as number,
      h1Text: JSON.parse((row.h1_text as string) || '[]'),
      h2Count: row.h2_count as number,
      h3Count: row.h3_count as number,
      wordCount: row.word_count as number,
      readabilityScore: row.readability_score as number | undefined,
      totalImages: row.total_images as number,
      imagesWithoutAlt: row.images_without_alt as number,
      imagesData: JSON.parse((row.images_data as string) || '[]'),
      hasSchema: !!(row.has_schema as number),
      schemaTypes: JSON.parse((row.schema_types as string) || '[]'),
      hasViewport: !!(row.has_viewport as number),
      viewportContent: row.viewport_content as string | undefined,
      keywords: JSON.parse((row.keywords as string) || '[]'),
      keywordDensity: JSON.parse((row.keyword_density as string) || '{}'),
      seoScore: row.seo_score as number,
      issues: JSON.parse((row.issues as string) || '[]'),
      warnings: JSON.parse((row.warnings as string) || '[]'),
      lastmod: row.lastmod as string | undefined,
      priority: row.priority as number | undefined,
      changefreq: row.changefreq as string | undefined,
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    }));

    return c.json({
      success: true,
      data: {
        pages,
        total,
        page: parseInt(page || '1', 10),
        pageSize: limit,
      },
    });
  } catch (error) {
    console.error('Error fetching pages:', error);
    return c.json({ success: false, error: 'Failed to fetch pages' }, 500);
  }
});

// Get single page details
seo.get('/projects/:projectId/pages/:pageId', async (c: Context<{ Bindings: Env }>) => {
  try {
    const projectId = c.req.param('projectId');
    const pageId = c.req.param('pageId');

    const result = await c.env.DB.prepare(`
      SELECT * FROM seo_pages WHERE id = ? AND project_id = ?
    `).bind(pageId, projectId).first();

    if (!result) {
      return c.json({ success: false, error: 'Page not found' }, 404);
    }

    const page: SEOPage = {
      id: result.id as string,
      projectId: result.project_id as string,
      url: result.url as string,
      status: result.status as SEOPage['status'],
      httpStatus: result.http_status as number | undefined,
      loadTimeMs: result.load_time_ms as number | undefined,
      contentSize: result.content_size as number | undefined,
      title: result.title as string | undefined,
      titleLength: result.title_length as number | undefined,
      metaDescription: result.meta_description as string | undefined,
      metaDescriptionLength: result.meta_description_length as number | undefined,
      canonicalUrl: result.canonical_url as string | undefined,
      robotsMeta: result.robots_meta as string | undefined,
      ogTitle: result.og_title as string | undefined,
      ogDescription: result.og_description as string | undefined,
      ogImage: result.og_image as string | undefined,
      ogType: result.og_type as string | undefined,
      twitterCard: result.twitter_card as string | undefined,
      twitterTitle: result.twitter_title as string | undefined,
      twitterDescription: result.twitter_description as string | undefined,
      twitterImage: result.twitter_image as string | undefined,
      h1Count: result.h1_count as number,
      h1Text: JSON.parse((result.h1_text as string) || '[]'),
      h2Count: result.h2_count as number,
      h3Count: result.h3_count as number,
      wordCount: result.word_count as number,
      readabilityScore: result.readability_score as number | undefined,
      totalImages: result.total_images as number,
      imagesWithoutAlt: result.images_without_alt as number,
      imagesData: JSON.parse((result.images_data as string) || '[]'),
      hasSchema: !!(result.has_schema as number),
      schemaTypes: JSON.parse((result.schema_types as string) || '[]'),
      hasViewport: !!(result.has_viewport as number),
      viewportContent: result.viewport_content as string | undefined,
      keywords: JSON.parse((result.keywords as string) || '[]'),
      keywordDensity: JSON.parse((result.keyword_density as string) || '{}'),
      seoScore: result.seo_score as number,
      issues: JSON.parse((result.issues as string) || '[]'),
      warnings: JSON.parse((result.warnings as string) || '[]'),
      lastmod: result.lastmod as string | undefined,
      priority: result.priority as number | undefined,
      changefreq: result.changefreq as string | undefined,
      createdAt: result.created_at as string,
      updatedAt: result.updated_at as string,
    };

    return c.json({ success: true, data: page });
  } catch (error) {
    console.error('Error fetching page:', error);
    return c.json({ success: false, error: 'Failed to fetch page' }, 500);
  }
});

// =====================
// Metrics & Dashboard
// =====================

// Get dashboard metrics
seo.get('/projects/:id/metrics', async (c: Context<{ Bindings: Env }>) => {
  try {
    const id = c.req.param('id');

    // Get page metrics
    const pagesResult = await c.env.DB.prepare(`
      SELECT
        COUNT(*) as total_pages,
        COUNT(CASE WHEN status = 'analyzed' THEN 1 END) as analyzed_pages,
        AVG(seo_score) as avg_score,
        AVG(word_count) as avg_word_count,
        AVG(load_time_ms) as avg_load_time,
        COUNT(CASE WHEN issues != '[]' THEN 1 END) as pages_with_issues,
        COUNT(CASE WHEN seo_score >= 90 THEN 1 END) as excellent,
        COUNT(CASE WHEN seo_score >= 70 AND seo_score < 90 THEN 1 END) as good,
        COUNT(CASE WHEN seo_score >= 50 AND seo_score < 70 THEN 1 END) as average,
        COUNT(CASE WHEN seo_score < 50 THEN 1 END) as poor
      FROM seo_pages WHERE project_id = ?
    `).bind(id).first();

    // Get cannibalization count
    const cannResult = await c.env.DB.prepare(`
      SELECT COUNT(*) as count FROM cannibalization_pairs WHERE project_id = ?
    `).bind(id).first();

    // Get link counts
    const internalLinksResult = await c.env.DB.prepare(`
      SELECT COUNT(*) as count FROM internal_links WHERE project_id = ?
    `).bind(id).first();

    const externalLinksResult = await c.env.DB.prepare(`
      SELECT COUNT(*) as count FROM external_links WHERE project_id = ?
    `).bind(id).first();

    // Get all pages to calculate issue breakdown
    const allPagesResult = await c.env.DB.prepare(`
      SELECT issues, warnings FROM seo_pages WHERE project_id = ?
    `).bind(id).all();

    let criticalIssues = 0;
    let warnings = 0;
    let infos = 0;
    const issueCount = new Map<string, number>();

    for (const row of allPagesResult.results || []) {
      const pageIssues = JSON.parse((row.issues as string) || '[]');
      const pageWarnings = JSON.parse((row.warnings as string) || '[]');

      for (const issue of pageIssues) {
        criticalIssues++;
        issueCount.set(issue.type, (issueCount.get(issue.type) || 0) + 1);
      }

      for (const warning of pageWarnings) {
        if (warning.severity === 'warning') {
          warnings++;
        } else if (warning.severity === 'info') {
          infos++;
        }
        issueCount.set(warning.type, (issueCount.get(warning.type) || 0) + 1);
      }
    }

    // Get top issues
    const commonIssues = Array.from(issueCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([type, count]) => ({ type, count }));

    // Calculate orphan pages (pages with no incoming internal links)
    const orphanResult = await c.env.DB.prepare(`
      SELECT COUNT(*) as count FROM seo_pages p
      WHERE p.project_id = ?
      AND NOT EXISTS (
        SELECT 1 FROM internal_links l WHERE l.target_page_id = p.id
      )
    `).bind(id).first();

    const metrics: DashboardMetrics = {
      totalPages: (pagesResult?.total_pages as number) || 0,
      analyzedPages: (pagesResult?.analyzed_pages as number) || 0,
      avgSeoScore: Math.round((pagesResult?.avg_score as number) || 0),
      criticalIssues,
      warnings,
      infos,
      avgWordCount: Math.round((pagesResult?.avg_word_count as number) || 0),
      avgLoadTime: Math.round((pagesResult?.avg_load_time as number) || 0),
      totalInternalLinks: (internalLinksResult?.count as number) || 0,
      totalExternalLinks: (externalLinksResult?.count as number) || 0,
      orphanPages: (orphanResult?.count as number) || 0,
      pagesWithNofollowLinks: 0, // TODO: Calculate
      cannibalizationPairs: (cannResult?.count as number) || 0,
      scoreDistribution: {
        excellent: (pagesResult?.excellent as number) || 0,
        good: (pagesResult?.good as number) || 0,
        average: (pagesResult?.average as number) || 0,
        poor: (pagesResult?.poor as number) || 0,
      },
      commonIssues,
    };

    return c.json({ success: true, data: metrics });
  } catch (error) {
    console.error('Error fetching metrics:', error);
    return c.json({ success: false, error: 'Failed to fetch metrics' }, 500);
  }
});

// =====================
// Cannibalization
// =====================

// Get cannibalization pairs
seo.get('/projects/:id/cannibalization', async (c: Context<{ Bindings: Env }>) => {
  try {
    const id = c.req.param('id');

    const result = await c.env.DB.prepare(`
      SELECT c.*,
             p1.url as page1_url, p1.title as page1_title, p1.seo_score as page1_score,
             p2.url as page2_url, p2.title as page2_title, p2.seo_score as page2_score
      FROM cannibalization_pairs c
      LEFT JOIN seo_pages p1 ON c.page_id_1 = p1.id
      LEFT JOIN seo_pages p2 ON c.page_id_2 = p2.id
      WHERE c.project_id = ?
      ORDER BY c.similarity_score DESC
    `).bind(id).all();

    const pairs = (result.results || []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      projectId: row.project_id as string,
      pageId1: row.page_id_1 as string,
      pageId2: row.page_id_2 as string,
      page1: {
        url: row.page1_url as string,
        title: row.page1_title as string,
        seoScore: row.page1_score as number,
      },
      page2: {
        url: row.page2_url as string,
        title: row.page2_title as string,
        seoScore: row.page2_score as number,
      },
      similarityScore: row.similarity_score as number,
      sharedKeywords: JSON.parse((row.shared_keywords as string) || '[]'),
      recommendation: row.recommendation as string | undefined,
      createdAt: row.created_at as string,
    }));

    return c.json({ success: true, data: pairs });
  } catch (error) {
    console.error('Error fetching cannibalization pairs:', error);
    return c.json({ success: false, error: 'Failed to fetch cannibalization data' }, 500);
  }
});

// Get similarity matrix
seo.get('/projects/:id/cannibalization/matrix', async (c: Context<{ Bindings: Env }>) => {
  try {
    const id = c.req.param('id');
    const limit = parseInt(c.req.query('limit') || '50', 10);

    // Get pages with keywords
    const result = await c.env.DB.prepare(`
      SELECT id, url, title, keywords, seo_score, h1_text
      FROM seo_pages
      WHERE project_id = ? AND keywords != '[]'
      ORDER BY seo_score DESC
      LIMIT ?
    `).bind(id, limit).all();

    const pages: SEOPage[] = (result.results || []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      projectId: id,
      url: row.url as string,
      status: 'analyzed' as const,
      title: row.title as string | undefined,
      h1Count: 0,
      h1Text: JSON.parse((row.h1_text as string) || '[]'),
      h2Count: 0,
      h3Count: 0,
      wordCount: 0,
      totalImages: 0,
      imagesWithoutAlt: 0,
      hasSchema: false,
      hasViewport: false,
      seoScore: row.seo_score as number,
      issues: [],
      warnings: [],
      keywords: JSON.parse((row.keywords as string) || '[]'),
      createdAt: '',
      updatedAt: '',
    }));

    const matrix = generateSimilarityMatrix(pages);

    return c.json({ success: true, data: matrix });
  } catch (error) {
    console.error('Error generating similarity matrix:', error);
    return c.json({ success: false, error: 'Failed to generate similarity matrix' }, 500);
  }
});

// Get keyword clusters
seo.get('/projects/:id/keyword-clusters', async (c: Context<{ Bindings: Env }>) => {
  try {
    const id = c.req.param('id');

    // Get all pages with keywords
    const result = await c.env.DB.prepare(`
      SELECT id, url, keywords FROM seo_pages WHERE project_id = ? AND keywords != '[]'
    `).bind(id).all();

    const pages: SEOPage[] = (result.results || []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      projectId: id,
      url: row.url as string,
      status: 'analyzed' as const,
      h1Count: 0,
      h1Text: [],
      h2Count: 0,
      h3Count: 0,
      wordCount: 0,
      totalImages: 0,
      imagesWithoutAlt: 0,
      hasSchema: false,
      hasViewport: false,
      seoScore: 0,
      issues: [],
      warnings: [],
      keywords: JSON.parse((row.keywords as string) || '[]'),
      createdAt: '',
      updatedAt: '',
    }));

    const clusters = identifyKeywordClusters(pages);

    return c.json({ success: true, data: clusters });
  } catch (error) {
    console.error('Error fetching keyword clusters:', error);
    return c.json({ success: false, error: 'Failed to fetch keyword clusters' }, 500);
  }
});

// =====================
// Export
// =====================

// Export project data
seo.get('/projects/:id/export', async (c: Context<{ Bindings: Env }>) => {
  try {
    const id = c.req.param('id');
    const format = c.req.query('format') || 'json';

    // Get project
    const projectResult = await c.env.DB.prepare(`
      SELECT * FROM seo_projects WHERE id = ?
    `).bind(id).first();

    if (!projectResult) {
      return c.json({ success: false, error: 'Project not found' }, 404);
    }

    // Get all pages
    const pagesResult = await c.env.DB.prepare(`
      SELECT * FROM seo_pages WHERE project_id = ?
    `).bind(id).all();

    // Get cannibalization data
    const cannResult = await c.env.DB.prepare(`
      SELECT * FROM cannibalization_pairs WHERE project_id = ?
    `).bind(id).all();

    const exportData = {
      project: {
        id: projectResult.id,
        name: projectResult.name,
        sitemapUrl: projectResult.sitemap_url,
        baseUrl: projectResult.base_url,
        status: projectResult.status,
        createdAt: projectResult.created_at,
        completedAt: projectResult.completed_at,
      },
      pages: (pagesResult.results || []).map((row: Record<string, unknown>) => ({
        url: row.url,
        title: row.title,
        seoScore: row.seo_score,
        httpStatus: row.http_status,
        loadTimeMs: row.load_time_ms,
        wordCount: row.word_count,
        h1Count: row.h1_count,
        hasSchema: !!row.has_schema,
        hasViewport: !!row.has_viewport,
        issues: JSON.parse((row.issues as string) || '[]'),
        warnings: JSON.parse((row.warnings as string) || '[]'),
      })),
      cannibalization: (cannResult.results || []).map((row: Record<string, unknown>) => ({
        pageId1: row.page_id_1,
        pageId2: row.page_id_2,
        similarityScore: row.similarity_score,
        sharedKeywords: JSON.parse((row.shared_keywords as string) || '[]'),
        recommendation: row.recommendation,
      })),
      exportedAt: new Date().toISOString(),
    };

    if (format === 'csv') {
      // Generate CSV for pages
      const headers = ['URL', 'Title', 'SEO Score', 'HTTP Status', 'Load Time (ms)', 'Word Count', 'H1 Count', 'Has Schema', 'Has Viewport', 'Issues Count'];
      const rows = exportData.pages.map((p: Record<string, unknown>) => [
        p.url,
        (p.title as string || '').replace(/,/g, ' '),
        p.seoScore,
        p.httpStatus,
        p.loadTimeMs,
        p.wordCount,
        p.h1Count,
        p.hasSchema ? 'Yes' : 'No',
        p.hasViewport ? 'Yes' : 'No',
        (p.issues as unknown[]).length,
      ].join(','));

      const csv = [headers.join(','), ...rows].join('\n');

      c.header('Content-Type', 'text/csv');
      c.header('Content-Disposition', `attachment; filename="seo-audit-${id}.csv"`);
      return c.body(csv);
    }

    c.header('Content-Type', 'application/json');
    c.header('Content-Disposition', `attachment; filename="seo-audit-${id}.json"`);
    return c.json(exportData);
  } catch (error) {
    console.error('Error exporting data:', error);
    return c.json({ success: false, error: 'Failed to export data' }, 500);
  }
});

export { seo };
