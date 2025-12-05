import { Hono } from 'hono'
import { Env } from '../index'
import { authMiddleware, clientMiddleware } from '../middleware/auth'
import { generateId, generateOrderNumber } from '../lib/utils'

export const clientRoutes = new Hono<{ Bindings: Env }>()

// Apply auth middleware to all routes
clientRoutes.use('*', authMiddleware, clientMiddleware)

// Get client's orders
clientRoutes.get('/orders', async (c) => {
  try {
    const user = c.get('user')

    const orders = await c.env.DB.prepare(`
      SELECT * FROM orders
      WHERE client_id = ? OR client_email = ?
      ORDER BY created_at DESC
    `).bind(user.sub, user.email).all()

    return c.json({
      success: true,
      data: orders.results,
    })
  } catch (error) {
    console.error('Get client orders error:', error)
    return c.json({ error: 'Failed to fetch orders' }, 500)
  }
})

// Get single order with details
clientRoutes.get('/orders/:orderId', async (c) => {
  try {
    const orderId = c.req.param('orderId')
    const user = c.get('user')

    const order = await c.env.DB.prepare(`
      SELECT * FROM orders
      WHERE id = ? AND (client_id = ? OR client_email = ?)
    `).bind(orderId, user.sub, user.email).first()

    if (!order) {
      return c.json({ error: 'Order not found' }, 404)
    }

    // Get related data
    const files = await c.env.DB.prepare(
      'SELECT * FROM order_files WHERE order_id = ? ORDER BY created_at DESC'
    ).bind(orderId).all()

    const messages = await c.env.DB.prepare(
      'SELECT * FROM order_messages WHERE order_id = ? ORDER BY created_at ASC'
    ).bind(orderId).all()

    const statusHistory = await c.env.DB.prepare(
      'SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at DESC'
    ).bind(orderId).all()

    return c.json({
      success: true,
      data: {
        ...order,
        files: files.results,
        messages: messages.results,
        status_history: statusHistory.results,
      },
    })
  } catch (error) {
    console.error('Get client order error:', error)
    return c.json({ error: 'Failed to fetch order' }, 500)
  }
})

// Create new order (for returning clients)
clientRoutes.post('/orders', async (c) => {
  try {
    const user = c.get('user')
    const body = await c.req.json()
    const { product_type, notes } = body

    if (!product_type) {
      return c.json({ error: 'Product type is required' }, 400)
    }

    // Get user details
    const userData = await c.env.DB.prepare(
      'SELECT * FROM users WHERE id = ?'
    ).bind(user.sub).first()

    const orderId = generateId()
    const orderNumber = generateOrderNumber()

    // Create order
    await c.env.DB.prepare(`
      INSERT INTO orders (id, order_number, client_id, client_name, client_email, client_phone, product_type, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      orderId,
      orderNumber,
      user.sub,
      userData?.name || user.name,
      user.email,
      userData?.phone || null,
      product_type,
      notes || null,
      'PENDING_REVIEW'
    ).run()

    // Create initial status history
    await c.env.DB.prepare(`
      INSERT INTO order_status_history (id, order_id, status, changed_by, notes)
      VALUES (?, ?, ?, ?, ?)
    `).bind(generateId(), orderId, 'PENDING_REVIEW', user.email, 'Order submitted').run()

    const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first()

    return c.json({
      success: true,
      message: 'Order created successfully',
      data: order,
    }, 201)
  } catch (error) {
    console.error('Create client order error:', error)
    return c.json({ error: 'Failed to create order' }, 500)
  }
})

// Send message on order
clientRoutes.post('/orders/:orderId/messages', async (c) => {
  try {
    const orderId = c.req.param('orderId')
    const user = c.get('user')
    const { message } = await c.req.json()

    if (!message) {
      return c.json({ error: 'Message is required' }, 400)
    }

    // Verify order belongs to user
    const order = await c.env.DB.prepare(`
      SELECT * FROM orders
      WHERE id = ? AND (client_id = ? OR client_email = ?)
    `).bind(orderId, user.sub, user.email).first()

    if (!order) {
      return c.json({ error: 'Order not found' }, 404)
    }

    // Create message
    const messageId = generateId()
    await c.env.DB.prepare(`
      INSERT INTO order_messages (id, order_id, sender_id, sender_name, sender_role, message)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(messageId, orderId, user.sub, user.name, 'client', message).run()

    return c.json({
      success: true,
      data: { id: messageId },
    })
  } catch (error) {
    console.error('Send client message error:', error)
    return c.json({ error: 'Failed to send message' }, 500)
  }
})
