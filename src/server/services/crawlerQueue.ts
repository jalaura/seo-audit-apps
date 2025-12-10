// Crawler Queue Service - In-memory queue for Cloudflare Workers
import type { SitemapEntry, SEOPage, CrawlJob, CrawlSettings } from '@/shared/types';
import { crawlSitemap } from './sitemap';
import { fetchPage, analyzePage } from './htmlParser';
import { convertToSEOPage } from './seoAnalyzer';
import { detectCannibalization } from './cannibalization';

interface CrawlTask {
  projectId: string;
  entry: SitemapEntry;
  retryCount: number;
}

interface CrawlState {
  projectId: string;
  job: CrawlJob;
  settings: CrawlSettings;
  queue: CrawlTask[];
  activeCount: number;
  results: SEOPage[];
  errors: { url: string; error: string }[];
  onProgress?: (state: CrawlState) => void;
}

// In-memory crawl states (per worker instance)
const crawlStates = new Map<string, CrawlState>();

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function initializeCrawl(
  projectId: string,
  sitemapUrl: string,
  settings: CrawlSettings,
  onProgress?: (state: CrawlState) => void
): Promise<CrawlJob> {
  // Fetch and parse sitemap
  const entries = await crawlSitemap(sitemapUrl, settings.userAgent, settings.maxPages);

  const jobId = generateId();
  const job: CrawlJob = {
    id: jobId,
    projectId,
    totalUrls: entries.length,
    crawledUrls: 0,
    analyzedUrls: 0,
    failedUrls: 0,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  const state: CrawlState = {
    projectId,
    job,
    settings,
    queue: entries.map(entry => ({
      projectId,
      entry,
      retryCount: 0,
    })),
    activeCount: 0,
    results: [],
    errors: [],
    onProgress,
  };

  crawlStates.set(projectId, state);

  return job;
}

export async function startCrawl(projectId: string): Promise<void> {
  const state = crawlStates.get(projectId);
  if (!state) {
    throw new Error('Crawl not initialized');
  }

  state.job.status = 'running';
  state.job.startedAt = new Date().toISOString();

  // Process queue with concurrency control
  await processQueue(state);
}

async function processQueue(state: CrawlState): Promise<void> {
  const { settings, queue } = state;
  const concurrency = settings.concurrency;

  while (queue.length > 0 || state.activeCount > 0) {
    // Fill up to concurrency limit
    while (state.activeCount < concurrency && queue.length > 0) {
      const task = queue.shift()!;
      state.activeCount++;

      // Process task (don't await, run in parallel)
      processTask(state, task).finally(() => {
        state.activeCount--;
      });
    }

    // Wait a bit before checking again
    await delay(100);

    // Check if we should stop
    if (state.job.status === 'paused' || state.job.status === 'failed') {
      break;
    }
  }

  // Complete job
  if (state.job.status === 'running') {
    state.job.status = 'completed';
    state.job.completedAt = new Date().toISOString();
  }
}

async function processTask(state: CrawlState, task: CrawlTask): Promise<void> {
  const { settings, job } = state;
  const { entry } = task;

  try {
    // Apply crawl delay
    if (settings.crawlDelay > 0) {
      await delay(settings.crawlDelay);
    }

    // Fetch page
    const { html, status, loadTime, size } = await fetchPage(
      entry.loc,
      settings.userAgent,
      settings.timeout
    );

    job.crawledUrls++;

    // Analyze page
    const analysis = analyzePage(entry.loc, html, status, loadTime, size);
    const pageId = generateId();
    const seoPage = convertToSEOPage(pageId, state.projectId, analysis, {
      lastmod: entry.lastmod,
      priority: entry.priority,
      changefreq: entry.changefreq,
    });

    state.results.push({
      ...seoPage,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as SEOPage);

    job.analyzedUrls++;

    // Notify progress
    if (state.onProgress) {
      state.onProgress(state);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // Retry logic
    if (task.retryCount < 2) {
      task.retryCount++;
      state.queue.push(task);
    } else {
      job.failedUrls++;
      state.errors.push({
        url: entry.loc,
        error: errorMessage,
      });
    }

    // Notify progress
    if (state.onProgress) {
      state.onProgress(state);
    }
  }
}

export function getCrawlState(projectId: string): CrawlState | undefined {
  return crawlStates.get(projectId);
}

export function pauseCrawl(projectId: string): boolean {
  const state = crawlStates.get(projectId);
  if (!state || state.job.status !== 'running') {
    return false;
  }

  state.job.status = 'paused';
  return true;
}

export function resumeCrawl(projectId: string): boolean {
  const state = crawlStates.get(projectId);
  if (!state || state.job.status !== 'paused') {
    return false;
  }

  state.job.status = 'running';
  processQueue(state); // Resume processing
  return true;
}

export function cancelCrawl(projectId: string): boolean {
  const state = crawlStates.get(projectId);
  if (!state) {
    return false;
  }

  state.job.status = 'failed';
  state.job.errorMessage = 'Cancelled by user';
  state.queue.length = 0; // Clear queue
  return true;
}

export function cleanupCrawl(projectId: string): void {
  crawlStates.delete(projectId);
}

export function getCrawlResults(projectId: string): {
  job: CrawlJob;
  pages: SEOPage[];
  errors: { url: string; error: string }[];
} | null {
  const state = crawlStates.get(projectId);
  if (!state) {
    return null;
  }

  return {
    job: state.job,
    pages: state.results,
    errors: state.errors,
  };
}

// Run cannibalization detection on crawl results
export function runCannibalizationDetection(projectId: string, threshold: number = 0.3) {
  const state = crawlStates.get(projectId);
  if (!state) {
    return [];
  }

  return detectCannibalization(state.results, threshold);
}
