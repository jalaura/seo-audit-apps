import { Hono } from 'hono'
import { Env } from '../index'
import { createToken, verifyToken } from '../lib/jwt'
import { hashPassword, verifyPassword, generateId } from '../lib/utils'
import { authMiddleware } from '../middleware/auth'

export const authRoutes = new Hono<{ Bindings: Env }>()

// Client login
authRoutes.post('/login', async (c) => {
  try {
    const { email, password } = await c.req.json()

    if (!email || !password) {
      return c.json({ error: 'Email and password are required' }, 400)
    }

    // Find user
    const user = await c.env.DB.prepare(
      'SELECT * FROM users WHERE email = ? AND role = ?'
    ).bind(email.toLowerCase(), 'client').first()

    if (!user) {
      return c.json({ error: 'Invalid credentials' }, 401)
    }

    // Verify password
    const isValid = await verifyPassword(password, user.password_hash as string)
    if (!isValid) {
      return c.json({ error: 'Invalid credentials' }, 401)
    }

    // Create token
    const token = await createToken(
      {
        sub: user.id as string,
        email: user.email as string,
        name: user.name as string,
        role: 'client',
      },
      c.env.JWT_SECRET
    )

    return c.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: 'client',
      },
    })
  } catch (error) {
    console.error('Login error:', error)
    return c.json({ error: 'Login failed' }, 500)
  }
})

// Admin login
authRoutes.post('/admin/login', async (c) => {
  try {
    const { email, password } = await c.req.json()

    if (!email || !password) {
      return c.json({ error: 'Email and password are required' }, 400)
    }

    // Find admin user
    const user = await c.env.DB.prepare(
      'SELECT * FROM users WHERE email = ? AND role = ?'
    ).bind(email.toLowerCase(), 'admin').first()

    if (!user) {
      // Check if using environment admin credentials
      if (email.toLowerCase() === c.env.ADMIN_EMAIL?.toLowerCase()) {
        const isValid = await verifyPassword(password, c.env.ADMIN_PASSWORD_HASH || '')
        if (isValid) {
          const token = await createToken(
            {
              sub: 'admin-default',
              email: c.env.ADMIN_EMAIL,
              name: 'Admin',
              role: 'admin',
            },
            c.env.JWT_SECRET
          )

          return c.json({
            success: true,
            token,
            user: {
              id: 'admin-default',
              email: c.env.ADMIN_EMAIL,
              name: 'Admin',
              role: 'admin',
            },
          })
        }
      }
      return c.json({ error: 'Invalid credentials' }, 401)
    }

    // Verify password
    const isValid = await verifyPassword(password, user.password_hash as string)
    if (!isValid) {
      return c.json({ error: 'Invalid credentials' }, 401)
    }

    // Create token
    const token = await createToken(
      {
        sub: user.id as string,
        email: user.email as string,
        name: user.name as string,
        role: 'admin',
      },
      c.env.JWT_SECRET
    )

    return c.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: 'admin',
      },
    })
  } catch (error) {
    console.error('Admin login error:', error)
    return c.json({ error: 'Login failed' }, 500)
  }
})

// Get current user
authRoutes.get('/me', authMiddleware, async (c) => {
  const user = c.get('user')
  return c.json({
    success: true,
    user: {
      id: user.sub,
      email: user.email,
      name: user.name,
      role: user.role,
    },
  })
})

// Register (for creating client accounts after payment)
authRoutes.post('/register', async (c) => {
  try {
    const { email, password, name, phone } = await c.req.json()

    if (!email || !password || !name) {
      return c.json({ error: 'Email, password, and name are required' }, 400)
    }

    // Check if user exists
    const existingUser = await c.env.DB.prepare(
      'SELECT id FROM users WHERE email = ?'
    ).bind(email.toLowerCase()).first()

    if (existingUser) {
      return c.json({ error: 'User already exists' }, 400)
    }

    // Hash password and create user
    const passwordHash = await hashPassword(password)
    const userId = generateId()

    await c.env.DB.prepare(
      'INSERT INTO users (id, email, password_hash, name, phone, role) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(userId, email.toLowerCase(), passwordHash, name, phone || null, 'client').run()

    // Create token
    const token = await createToken(
      {
        sub: userId,
        email: email.toLowerCase(),
        name,
        role: 'client',
      },
      c.env.JWT_SECRET
    )

    return c.json({
      success: true,
      token,
      user: {
        id: userId,
        email: email.toLowerCase(),
        name,
        role: 'client',
      },
    })
  } catch (error) {
    console.error('Registration error:', error)
    return c.json({ error: 'Registration failed' }, 500)
  }
})
