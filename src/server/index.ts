import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { authRoutes } from './routes/auth'
import { orderRoutes } from './routes/orders'
import { adminRoutes } from './routes/admin'
import { clientRoutes } from './routes/client'
import { webhookRoutes } from './routes/webhooks'
import { fileRoutes } from './routes/files'

export interface Env {
  DB: D1Database
  JWT_SECRET: string
  APP_URL: string
  APP_NAME: string
  LEMONSQUEEZY_API_KEY: string
  LEMONSQUEEZY_STORE_ID: string
  LEMONSQUEEZY_WEBHOOK_SECRET: string
  RESEND_API_KEY: string
  FROM_EMAIL: string
  ADMIN_EMAIL: string
  ADMIN_PASSWORD_HASH: string
}

const app = new Hono<{ Bindings: Env }>()

// Middleware
app.use('*', logger())
app.use('/api/*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}))

// Health check
app.get('/api/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// Routes
app.route('/api/auth', authRoutes)
app.route('/api/orders', orderRoutes)
app.route('/api/admin', adminRoutes)
app.route('/api/client', clientRoutes)
app.route('/api/webhooks', webhookRoutes)
app.route('/api/files', fileRoutes)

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
