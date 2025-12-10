import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { seo } from './routes/seo'

export interface Env {
  DB: D1Database
  FILES_BUCKET: R2Bucket
  APP_URL: string
  APP_NAME: string
}

const app = new Hono<{ Bindings: Env }>()

// Middleware
app.use('*', logger())
app.use('/api/*', cors({
  origin: (origin, c) => {
    // Allow requests from the configured APP_URL
    const appUrl = c.env.APP_URL || 'http://localhost:3000'
    const allowedOrigins = [
      appUrl,
      'http://localhost:3000',
      'http://localhost:5173',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:5173',
    ]

    // In development, allow localhost origins
    if (origin && allowedOrigins.includes(origin)) {
      return origin
    }

    return appUrl
  },
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}))

// Health check
app.get('/api/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// SEO Audit Routes
app.route('/api/seo', seo)

// 404 handler
app.notFound((c) => {
  return c.json({ error: 'Not found' }, 404)
})

// Error handler
app.onError((err, c) => {
  console.error('Server error:', err)
  return c.json({ error: 'Internal server error' }, 500)
})

export default app
