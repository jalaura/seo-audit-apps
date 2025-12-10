-- SEO Audit Application Schema

-- Projects table - stores audit projects
CREATE TABLE IF NOT EXISTS seo_projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sitemap_url TEXT NOT NULL,
  base_url TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'crawling', 'analyzing', 'completed', 'failed')),
  settings TEXT, -- JSON: concurrency, user_agent, etc.
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  completed_at TEXT
);

-- Crawl jobs - tracks crawl progress
CREATE TABLE IF NOT EXISTS crawl_jobs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES seo_projects(id) ON DELETE CASCADE,
  total_urls INTEGER DEFAULT 0,
  crawled_urls INTEGER DEFAULT 0,
  analyzed_urls INTEGER DEFAULT 0,
  failed_urls INTEGER DEFAULT 0,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'paused', 'completed', 'failed')),
  error_message TEXT,
  started_at TEXT,
  completed_at TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Pages table - stores each crawled URL
CREATE TABLE IF NOT EXISTS seo_pages (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES seo_projects(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'crawling', 'analyzed', 'failed')),
  http_status INTEGER,
  load_time_ms INTEGER,
  content_size INTEGER,

  -- Meta tags
  title TEXT,
  title_length INTEGER,
  meta_description TEXT,
  meta_description_length INTEGER,
  canonical_url TEXT,
  robots_meta TEXT,

  -- Open Graph
  og_title TEXT,
  og_description TEXT,
  og_image TEXT,
  og_type TEXT,

  -- Twitter Cards
  twitter_card TEXT,
  twitter_title TEXT,
  twitter_description TEXT,
  twitter_image TEXT,

  -- Content analysis
  h1_count INTEGER DEFAULT 0,
  h1_text TEXT, -- JSON array
  h2_count INTEGER DEFAULT 0,
  h3_count INTEGER DEFAULT 0,
  word_count INTEGER DEFAULT 0,
  readability_score REAL,

  -- Images
  total_images INTEGER DEFAULT 0,
  images_without_alt INTEGER DEFAULT 0,
  images_data TEXT, -- JSON array of image info

  -- Schema markup
  has_schema BOOLEAN DEFAULT 0,
  schema_types TEXT, -- JSON array

  -- Mobile/viewport
  has_viewport BOOLEAN DEFAULT 0,
  viewport_content TEXT,

  -- Keywords (extracted)
  keywords TEXT, -- JSON array of top keywords with frequencies
  keyword_density TEXT, -- JSON object

  -- SEO Score
  seo_score INTEGER DEFAULT 0,
  issues TEXT, -- JSON array of issues
  warnings TEXT, -- JSON array of warnings

  -- Timestamps from sitemap
  lastmod TEXT,
  priority REAL,
  changefreq TEXT,

  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- Internal links table
CREATE TABLE IF NOT EXISTS internal_links (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES seo_projects(id) ON DELETE CASCADE,
  source_page_id TEXT NOT NULL REFERENCES seo_pages(id) ON DELETE CASCADE,
  target_url TEXT NOT NULL,
  target_page_id TEXT REFERENCES seo_pages(id) ON DELETE SET NULL,
  anchor_text TEXT,
  is_nofollow BOOLEAN DEFAULT 0,
  link_position TEXT, -- 'header', 'content', 'footer', 'sidebar', 'nav'
  created_at TEXT DEFAULT (datetime('now'))
);

-- External links table
CREATE TABLE IF NOT EXISTS external_links (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES seo_projects(id) ON DELETE CASCADE,
  source_page_id TEXT NOT NULL REFERENCES seo_pages(id) ON DELETE CASCADE,
  target_url TEXT NOT NULL,
  anchor_text TEXT,
  is_nofollow BOOLEAN DEFAULT 0,
  is_sponsored BOOLEAN DEFAULT 0,
  is_ugc BOOLEAN DEFAULT 0,
  http_status INTEGER, -- For link checking
  created_at TEXT DEFAULT (datetime('now'))
);

-- Cannibalization detection results
CREATE TABLE IF NOT EXISTS cannibalization_pairs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES seo_projects(id) ON DELETE CASCADE,
  page_id_1 TEXT NOT NULL REFERENCES seo_pages(id) ON DELETE CASCADE,
  page_id_2 TEXT NOT NULL REFERENCES seo_pages(id) ON DELETE CASCADE,
  similarity_score REAL NOT NULL,
  shared_keywords TEXT, -- JSON array
  recommendation TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Audit history for comparisons
CREATE TABLE IF NOT EXISTS audit_snapshots (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES seo_projects(id) ON DELETE CASCADE,
  snapshot_data TEXT NOT NULL, -- JSON blob of metrics at this point
  created_at TEXT DEFAULT (datetime('now'))
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_seo_pages_project ON seo_pages(project_id);
CREATE INDEX IF NOT EXISTS idx_seo_pages_url ON seo_pages(url);
CREATE INDEX IF NOT EXISTS idx_seo_pages_status ON seo_pages(status);
CREATE INDEX IF NOT EXISTS idx_internal_links_project ON internal_links(project_id);
CREATE INDEX IF NOT EXISTS idx_internal_links_source ON internal_links(source_page_id);
CREATE INDEX IF NOT EXISTS idx_internal_links_target ON internal_links(target_page_id);
CREATE INDEX IF NOT EXISTS idx_external_links_project ON external_links(project_id);
CREATE INDEX IF NOT EXISTS idx_cannibalization_project ON cannibalization_pairs(project_id);
