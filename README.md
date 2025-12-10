# SEO Audit Web Application

A comprehensive full-stack web application for auditing websites' SEO health. Crawl websites using sitemap.xml, analyze each URL for SEO best practices, detect keyword cannibalization, and track internal/external links.

## Features

### 1. Sitemap Crawler
- Parse sitemap.xml from user-provided URL
- Support for nested sitemaps and sitemap indexes
- Extract all URLs with metadata (lastmod, priority, changefreq)
- Handle large sitemaps with configurable limits
- Queue-based crawling system with configurable concurrency

### 2. SEO Analysis Engine
Analyzes each URL for:
- **Meta Tags**: title, description, canonical, robots
- **Open Graph**: og:title, og:description, og:image, og:type
- **Twitter Cards**: card type, title, description, image
- **Headings Structure**: H1-H6 hierarchy and optimization
- **Content Quality**: word count, keyword density, readability score
- **Images**: alt tags, lazy loading detection
- **Page Speed**: load time measurement
- **Mobile Friendly**: viewport meta tag detection
- **Schema Markup**: JSON-LD and microdata detection

### 3. Keyword Cannibalization Detection
- Extract main keywords from each page (title, H1, content)
- Calculate keyword similarity using TF-IDF and cosine similarity
- Flag pages targeting identical/similar keywords
- Provide recommendations for consolidation
- Generate similarity matrix visualization

### 4. Dashboard & Reporting
- Overview dashboard with key metrics
- Score distribution visualization
- Detailed page-by-page reports
- Common issues breakdown
- Export to CSV/JSON formats
- Filter and search functionality

## Tech Stack

- **Frontend**: React 18 with TypeScript, Tailwind CSS, Lucide Icons
- **Backend**: Hono (Cloudflare Workers optimized)
- **Database**: Cloudflare D1 (SQLite)
- **Deployment**: Cloudflare Pages + Workers

## Project Structure

```
/src
  /client                    # Frontend React application
    /components              # Reusable UI components
      /seo                   # SEO-specific components
        - ScoreCircle.tsx    # Circular score visualization
        - IssuesList.tsx     # Issues display component
        - PageCard.tsx       # Page card/table components
        - ProgressBar.tsx    # Progress indicators
        - SimilarityHeatmap.tsx  # Cannibalization matrix
        - StatCard.tsx       # Statistics cards
      /ui                    # Generic UI components
    /hooks                   # Custom React hooks
      - useSEO.ts            # SEO API hooks
    /lib                     # Utilities and API client
      - api.ts               # Base API client
      - seoApi.ts            # SEO-specific API functions
    /pages                   # Page components
      - ProjectsPage.tsx     # Projects list
      - DashboardPage.tsx    # Project dashboard
      - PageDetailPage.tsx   # Individual page analysis
    /styles
      - globals.css          # Global styles and Tailwind
    - App.tsx                # Main app component
    - main.tsx               # Entry point

  /server                    # Backend Cloudflare Worker
    /routes
      - seo.ts               # SEO API routes
    /services
      - sitemap.ts           # Sitemap parser
      - htmlParser.ts        # HTML content extraction
      - seoAnalyzer.ts       # SEO analysis engine
      - cannibalization.ts   # Keyword cannibalization detection
      - crawlerQueue.ts      # Crawl queue management
    - index.ts               # Server entry point

  /shared                    # Shared types
    - types.ts               # TypeScript interfaces

/migrations                  # Database migrations
  - 0003_seo_audit_schema.sql  # SEO audit tables
```

## Getting Started

### Prerequisites
- Node.js 18+
- npm or pnpm
- Cloudflare account (for deployment)

### Local Development

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Set up local database**
   ```bash
   npm run db:migrate
   ```

3. **Start development servers**

   In one terminal, start the frontend:
   ```bash
   npm run dev
   ```

   In another terminal, start the backend worker:
   ```bash
   npm run dev:worker
   ```

4. **Access the application**
   - Frontend: http://localhost:3000
   - API: http://localhost:8787

### Production Deployment

1. **Configure Cloudflare**
   - Create a D1 database in your Cloudflare dashboard
   - Update `wrangler.toml` with your database ID

2. **Run migrations**
   ```bash
   npm run db:migrate:prod
   ```

3. **Deploy**
   ```bash
   npm run deploy
   ```

## API Endpoints

### Projects
- `GET /api/seo/projects` - List all projects
- `POST /api/seo/projects` - Create a new project
- `GET /api/seo/projects/:id` - Get project details
- `DELETE /api/seo/projects/:id` - Delete a project

### Crawling
- `POST /api/seo/projects/:id/crawl` - Start crawling
- `GET /api/seo/projects/:id/crawl/progress` - Get crawl progress
- `POST /api/seo/projects/:id/crawl/pause` - Pause crawl
- `POST /api/seo/projects/:id/crawl/resume` - Resume crawl
- `POST /api/seo/projects/:id/crawl/cancel` - Cancel crawl

### Pages
- `GET /api/seo/projects/:id/pages` - List analyzed pages (with filters)
- `GET /api/seo/projects/:projectId/pages/:pageId` - Get page details

### Metrics & Analysis
- `GET /api/seo/projects/:id/metrics` - Get dashboard metrics
- `GET /api/seo/projects/:id/cannibalization` - Get cannibalization pairs
- `GET /api/seo/projects/:id/cannibalization/matrix` - Get similarity matrix
- `GET /api/seo/projects/:id/keyword-clusters` - Get keyword clusters

### Export
- `GET /api/seo/projects/:id/export?format=json|csv` - Export project data

## Usage Guide

### 1. Create a New Audit
1. Click "New Audit" button
2. Enter a project name
3. Paste the sitemap.xml URL
4. Click "Create Audit"

### 2. Start Crawling
1. On the project dashboard, click "Start Crawl"
2. Watch real-time progress as pages are crawled and analyzed
3. Wait for completion or manage crawl (pause/resume/cancel)

### 3. Review Results
- **Overview Tab**: See key metrics, score distribution, and common issues
- **Pages Tab**: Browse all analyzed pages with filtering and sorting
- **Cannibalization Tab**: Review pages competing for the same keywords
- **Export Tab**: Download audit data in JSON or CSV format

### 4. Page Analysis
Click on any page to see detailed analysis including:
- SEO score with breakdown
- Meta tags analysis
- Open Graph and Twitter Card status
- Heading structure
- Keyword extraction
- Issues and recommendations

## SEO Scoring

Pages are scored 0-100 based on:
- **Critical issues** (-15 each): Missing title, missing description, missing H1, missing viewport
- **Warnings** (-5 each): Title/description length issues, multiple H1s, low word count, missing alt text, slow load time
- **Info** (-1 each): Missing OG tags, Twitter Cards, schema markup
- **Bonuses** (+3-5): Optimal title/description length, single H1, good word count, complete schema, fast load time

Score ratings:
- **Excellent**: 90-100
- **Good**: 70-89
- **Average**: 50-69
- **Poor**: 0-49

## Configuration

### Crawl Settings
```typescript
{
  concurrency: 3,        // Parallel requests
  userAgent: 'SEO-Audit-Bot/1.0',
  maxPages: 500,         // Maximum pages to crawl
  respectRobotsTxt: true,
  crawlDelay: 100,       // ms between requests
  timeout: 30000,        // Request timeout
  followRedirects: true,
  maxRedirects: 5
}
```

## Example Sitemap for Testing

You can test the application with any public sitemap. Here's an example structure:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://example.com/</loc>
    <lastmod>2024-01-01</lastmod>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>https://example.com/about</loc>
    <lastmod>2024-01-01</lastmod>
    <priority>0.8</priority>
  </url>
</urlset>
```

## Screenshots

### Projects List
Create and manage multiple SEO audit projects.

### Dashboard Overview
View key metrics, score distribution, and common issues at a glance.

### Page Analysis
Detailed breakdown of individual page SEO factors.

### Cannibalization Detection
Identify pages competing for the same keywords.

## License

MIT License

---

Built with React, TypeScript, and Cloudflare
