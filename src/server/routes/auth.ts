import { Hono } from 'hono'
import { Env } from '../index'
import { createToken, verifyToken } from '../lib/jwt'
import { hashPassword, verifyPassword, generateId, generatePassword } from '../lib/utils'
import { createToken } from '../lib/jwt'
import { hashPassword, verifyPassword, generateId } from '../lib/utils'
import { authMiddleware } from '../middleware/auth'
import { sendPasswordResetEmail } from '../services/email'

export const authRoutes = new Hono<{ Bindings: Env }>()

// Generate a secure reset token
async function generateResetToken(): Promise<{ token: string; hash: string }> {
  const token = generatePassword(32) // Use random string generator
  const encoder = new TextEncoder()
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(token))
  const hash = Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
  return { token, hash }
}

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

// Request password reset
authRoutes.post('/forgot-password', async (c) => {
  try {
    const { email } = await c.req.json()

    if (!email) {
      return c.json({ error: 'Email is required' }, 400)
    }

    // Find user
    const user = await c.env.DB.prepare(
      'SELECT * FROM users WHERE email = ?'
    ).bind(email.toLowerCase()).first()

    // Always return success to prevent email enumeration
    if (!user) {
      return c.json({
        success: true,
        message: 'If an account exists with this email, you will receive a password reset link.',
      })
    }

    // Generate reset token
    const { token, hash } = await generateResetToken()
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString() // 1 hour

    // Invalidate any existing tokens for this user
    await c.env.DB.prepare(
      'DELETE FROM password_reset_tokens WHERE user_id = ?'
    ).bind(user.id).run()

    // Save new token
    await c.env.DB.prepare(`
      INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at)
      VALUES (?, ?, ?, ?)
    `).bind(generateId(), user.id, hash, expiresAt).run()

    // Send email
    const resetUrl = `${c.env.APP_URL}/reset-password?token=${token}&email=${encodeURIComponent(user.email as string)}`
    try {
      await sendPasswordResetEmail(c.env, {
        to: user.email as string,
        name: user.name as string,
        resetUrl,
      })
    } catch (e) {
      console.error('Failed to send reset email:', e)
    }

    return c.json({
      success: true,
      message: 'If an account exists with this email, you will receive a password reset link.',
    })
  } catch (error) {
    console.error('Forgot password error:', error)
    return c.json({ error: 'Failed to process request' }, 500)
  }
})

// Reset password with token
authRoutes.post('/reset-password', async (c) => {
  try {
    const { email, token, password } = await c.req.json()

    if (!email || !token || !password) {
      return c.json({ error: 'Email, token, and password are required' }, 400)
    }

    if (password.length < 8) {
      return c.json({ error: 'Password must be at least 8 characters' }, 400)
    }

    // Find user
    const user = await c.env.DB.prepare(
      'SELECT * FROM users WHERE email = ?'
    ).bind(email.toLowerCase()).first()

    if (!user) {
      return c.json({ error: 'Invalid or expired reset link' }, 400)
    }

    // Hash the provided token to compare
    const encoder = new TextEncoder()
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(token))
    const tokenHash = Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')

    // Find valid token
    const resetToken = await c.env.DB.prepare(`
      SELECT * FROM password_reset_tokens
      WHERE user_id = ? AND token_hash = ? AND used_at IS NULL AND expires_at > datetime('now')
    `).bind(user.id, tokenHash).first()

    if (!resetToken) {
      return c.json({ error: 'Invalid or expired reset link' }, 400)
    }

    // Hash new password and update user
    const passwordHash = await hashPassword(password)
    await c.env.DB.prepare(
      'UPDATE users SET password_hash = ?, updated_at = datetime("now") WHERE id = ?'
    ).bind(passwordHash, user.id).run()

    // Mark token as used
    await c.env.DB.prepare(
      'UPDATE password_reset_tokens SET used_at = datetime("now") WHERE id = ?'
    ).bind(resetToken.id).run()

    return c.json({
      success: true,
      message: 'Password has been reset successfully. You can now log in.',
    })
  } catch (error) {
    console.error('Reset password error:', error)
    return c.json({ error: 'Failed to reset password' }, 500)
  }
})

// Create password (for new accounts via payment webhook)
authRoutes.post('/set-password', async (c) => {
  try {
    const { email, token, password } = await c.req.json()

    if (!email || !token || !password) {
      return c.json({ error: 'Email, token, and password are required' }, 400)
    }

    if (password.length < 8) {
      return c.json({ error: 'Password must be at least 8 characters' }, 400)
    }

    // Use the same flow as reset password
    const encoder = new TextEncoder()
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(token))
    const tokenHash = Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')

    const user = await c.env.DB.prepare(
      'SELECT * FROM users WHERE email = ?'
    ).bind(email.toLowerCase()).first()

    if (!user) {
      return c.json({ error: 'Invalid or expired link' }, 400)
    }

    const resetToken = await c.env.DB.prepare(`
      SELECT * FROM password_reset_tokens
      WHERE user_id = ? AND token_hash = ? AND used_at IS NULL AND expires_at > datetime('now')
    `).bind(user.id, tokenHash).first()

    if (!resetToken) {
      return c.json({ error: 'Invalid or expired link' }, 400)
    }

    // Hash password and update user
    const passwordHash = await hashPassword(password)
    await c.env.DB.prepare(
      'UPDATE users SET password_hash = ?, updated_at = datetime("now") WHERE id = ?'
    ).bind(passwordHash, user.id).run()

    // Mark token as used
    await c.env.DB.prepare(
      'UPDATE password_reset_tokens SET used_at = datetime("now") WHERE id = ?'
    ).bind(resetToken.id).run()

    // Create login token
    const authToken = await createToken(
      {
        sub: user.id as string,
        email: user.email as string,
        name: user.name as string,
        role: user.role as 'client' | 'admin',
      },
      c.env.JWT_SECRET
    )

    return c.json({
      success: true,
      token: authToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    })
  } catch (error) {
    console.error('Set password error:', error)
    return c.json({ error: 'Failed to set password' }, 500)
  }
})
