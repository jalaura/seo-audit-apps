import { Hono } from 'hono'
import { Env } from '../index'
import { generateId, generateOrderNumber } from '../lib/utils'

export const orderRoutes = new Hono<{ Bindings: Env }>()

// Create a new order (public - for job request form)
orderRoutes.post('/', async (c) => {
  try {
    const body = await c.req.json()
    const { client_name, client_email, client_phone, product_type, notes } = body

    // Validation
    if (!client_name || !client_email || !product_type) {
      return c.json({ error: 'Name, email, and product type are required' }, 400)
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(client_email)) {
      return c.json({ error: 'Invalid email format' }, 400)
    }

    const orderId = generateId()
    const orderNumber = generateOrderNumber()

    // Create order
    await c.env.DB.prepare(`
      INSERT INTO orders (id, order_number, client_name, client_email, client_phone, product_type, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      orderId,
      orderNumber,
      client_name,
      client_email.toLowerCase(),
      client_phone || null,
      product_type,
      notes || null,
      'PENDING_REVIEW'
    ).run()

    // Create initial status history
    await c.env.DB.prepare(`
      INSERT INTO order_status_history (id, order_id, status, changed_by, notes)
      VALUES (?, ?, ?, ?, ?)
    `).bind(
      generateId(),
      orderId,
      'PENDING_REVIEW',
      'system',
      'Order submitted'
    ).run()

    // Fetch the created order
    const order = await c.env.DB.prepare(
      'SELECT * FROM orders WHERE id = ?'
    ).bind(orderId).first()

    return c.json({
      success: true,
      message: 'Order submitted successfully',
      data: order,
    }, 201)
  } catch (error) {
    console.error('Create order error:', error)
    return c.json({ error: 'Failed to create order' }, 500)
  }
})

// Get order by ID (public - for tracking)
orderRoutes.get('/:orderId', async (c) => {
  try {
    const orderId = c.req.param('orderId')

    const order = await c.env.DB.prepare(
      'SELECT * FROM orders WHERE id = ? OR order_number = ?'
    ).bind(orderId, orderId).first()

    if (!order) {
      return c.json({ error: 'Order not found' }, 404)
    }

    return c.json({
      success: true,
      data: {
        id: order.id,
        order_number: order.order_number,
        status: order.status,
        product_type: order.product_type,
        created_at: order.created_at,
      },
    })
  } catch (error) {
    console.error('Get order error:', error)
    return c.json({ error: 'Failed to fetch order' }, 500)
  }
})
