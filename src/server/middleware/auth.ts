import { Context, Next } from 'hono'
import { verifyToken, JWTPayload } from '../lib/jwt'
import { Env } from '../index'

declare module 'hono' {
  interface ContextVariableMap {
    user: JWTPayload
  }
}

export async function authMiddleware(c: Context<{ Bindings: Env }>, next: Next) {
  const authHeader = c.req.header('Authorization')

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized' }, 401)
  }

  const token = authHeader.substring(7)
  const payload = await verifyToken(token, c.env.JWT_SECRET)

  if (!payload) {
    return c.json({ error: 'Invalid token' }, 401)
  }

  c.set('user', payload)
  await next()
}

export async function adminMiddleware(c: Context<{ Bindings: Env }>, next: Next) {
  const user = c.get('user')

  if (!user || user.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403)
  }

  await next()
}

export async function clientMiddleware(c: Context<{ Bindings: Env }>, next: Next) {
  const user = c.get('user')

  if (!user || user.role !== 'client') {
    return c.json({ error: 'Forbidden' }, 403)
  }

  await next()
}
