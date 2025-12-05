import { Hono } from 'hono'
import { Env } from '../index'
import { generateId, generatePassword, hashPassword } from '../lib/utils'
import { sendWelcomeEmail } from '../services/email'

export const webhookRoutes = new Hono<{ Bindings: Env }>()

// LemonSqueezy webhook handler
webhookRoutes.post('/lemonsqueezy', async (c) => {
  try {
    const signature = c.req.header('X-Signature')
    const rawBody = await c.req.text()

    // Verify webhook signature
    if (c.env.LEMONSQUEEZY_WEBHOOK_SECRET) {
      const encoder = new TextEncoder()
      const key = await crypto.subtle.importKey(
        'raw',
        encoder.encode(c.env.LEMONSQUEEZY_WEBHOOK_SECRET),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      )

      const signatureBuffer = await crypto.subtle.sign(
        'HMAC',
        key,
        encoder.encode(rawBody)
      )

      const computedSignature = Array.from(new Uint8Array(signatureBuffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('')

      if (signature !== computedSignature) {
        console.error('Invalid webhook signature')
        return c.json({ error: 'Invalid signature' }, 401)
      }
    }

    const payload = JSON.parse(rawBody)
    const eventName = payload.meta?.event_name

    console.log('LemonSqueezy webhook event:', eventName)

    switch (eventName) {
      case 'order_created':
        await handleOrderCreated(c.env, payload)
        break
      case 'order_refunded':
        await handleOrderRefunded(c.env, payload)
        break
      default:
        console.log('Unhandled webhook event:', eventName)
    }

    return c.json({ success: true })
  } catch (error) {
    console.error('Webhook error:', error)
    return c.json({ error: 'Webhook processing failed' }, 500)
  }
})

async function handleOrderCreated(env: Env, payload: any) {
  const customData = payload.meta?.custom_data || {}
  const orderId = customData.order_id

  if (!orderId) {
    console.error('No order_id in webhook custom data')
    return
  }

  // Get order details
  const order = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first()

  if (!order) {
    console.error('Order not found:', orderId)
    return
  }

  const lemonSqueezyId = payload.data?.id
  const amount = payload.data?.attributes?.total || 0
  const currency = payload.data?.attributes?.currency || 'USD'

  // Update order status
  await env.DB.prepare(`
    UPDATE orders
    SET status = 'IN_PRODUCTION', payment_id = ?, payment_status = 'completed', updated_at = datetime('now')
    WHERE id = ?
  `).bind(lemonSqueezyId, orderId).run()

  // Create payment record
  await env.DB.prepare(`
    INSERT INTO payments (id, order_id, lemon_squeezy_id, amount, currency, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `).bind(generateId(), orderId, lemonSqueezyId, amount, currency, 'completed').run()

  // Add status history
  await env.DB.prepare(`
    INSERT INTO order_status_history (id, order_id, status, changed_by, notes)
    VALUES (?, ?, ?, ?, ?)
  `).bind(generateId(), orderId, 'IN_PRODUCTION', 'system', 'Payment received, order in production').run()

  // Check if client account exists
  let user = await env.DB.prepare(
    'SELECT * FROM users WHERE email = ?'
  ).bind((order.client_email as string).toLowerCase()).first()

  if (!user) {
    // Create client account with placeholder password (user will set via email link)
    const userId = generateId()
    const tempPasswordHash = await hashPassword(generatePassword(32)) // Placeholder, will be replaced

    await env.DB.prepare(`
      INSERT INTO users (id, email, password_hash, name, phone, role)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(
      userId,
      (order.client_email as string).toLowerCase(),
      tempPasswordHash,
      order.client_name,
      order.client_phone,
      'client'
    ).run()

    // Update order with client_id
    await env.DB.prepare(
      'UPDATE orders SET client_id = ? WHERE id = ?'
    ).bind(userId, orderId).run()

    // Generate password setup token (same as reset token, but for new accounts)
    const setupToken = generatePassword(32)
    const encoder = new TextEncoder()
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(setupToken))
    const tokenHash = Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // 24 hours

    await env.DB.prepare(`
      INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at)
      VALUES (?, ?, ?, ?)
    `).bind(generateId(), userId, tokenHash, expiresAt).run()

    // Send welcome email with password setup link
    const setupUrl = `${env.APP_URL}/set-password?token=${setupToken}&email=${encodeURIComponent(order.client_email as string)}`
    try {
      await sendWelcomeEmail(env, {
        to: order.client_email as string,
        name: order.client_name as string,
        orderNumber: order.order_number as string,
        email: order.client_email as string,
        setupUrl,
      })
    } catch (e) {
      console.error('Failed to send welcome email:', e)
    }
  } else {
    // Update order with existing client_id
    await env.DB.prepare(
      'UPDATE orders SET client_id = ? WHERE id = ?'
    ).bind(user.id, orderId).run()
  }
}

async function handleOrderRefunded(env: Env, payload: any) {
  const lemonSqueezyId = payload.data?.id

  // Update payment status
  await env.DB.prepare(`
    UPDATE payments
    SET status = 'refunded', updated_at = datetime('now')
    WHERE lemon_squeezy_id = ?
  `).bind(lemonSqueezyId).run()

  // Get order from payment
  const payment = await env.DB.prepare(
    'SELECT order_id FROM payments WHERE lemon_squeezy_id = ?'
  ).bind(lemonSqueezyId).first()

  if (payment) {
    await env.DB.prepare(`
      UPDATE orders
      SET payment_status = 'refunded', updated_at = datetime('now')
      WHERE id = ?
    `).bind(payment.order_id).run()

    await env.DB.prepare(`
      INSERT INTO order_status_history (id, order_id, status, changed_by, notes)
      VALUES (?, ?, ?, ?, ?)
    `).bind(generateId(), payment.order_id, 'CANCELLED', 'system', 'Payment refunded').run()
  }
}
