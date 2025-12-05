import { Hono } from 'hono'
import { Env } from '../index'
import { authMiddleware, adminMiddleware } from '../middleware/auth'
import { generateId } from '../lib/utils'
import { createCheckoutLink } from '../services/lemonsqueezy'
import { sendPaymentLinkEmail, sendMessageNotificationEmail, sendStatusUpdateEmail } from '../services/email'

// Status labels for email notifications
const STATUS_LABELS: Record<string, string> = {
  PENDING_REVIEW: 'Pending Review',
  AWAITING_CLIENT_INFO: 'Awaiting Your Information',
  APPROVED: 'Approved',
  AWAITING_PAYMENT: 'Awaiting Payment',
  IN_PRODUCTION: 'In Production',
  REVIEWING_DRAFTS: 'Review Drafts Ready',
  FINAL_DELIVERY: 'Final Delivery Ready',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

// Statuses that should trigger email notifications
const NOTIFY_STATUSES = [
  'IN_PRODUCTION',
  'REVIEWING_DRAFTS',
  'FINAL_DELIVERY',
  'COMPLETED',
]

export const adminRoutes = new Hono<{ Bindings: Env }>()

// Apply auth middleware to all routes
adminRoutes.use('*', authMiddleware, adminMiddleware)

// Get dashboard stats
adminRoutes.get('/stats', async (c) => {
  try {
    const totalOrders = await c.env.DB.prepare('SELECT COUNT(*) as count FROM orders').first()
    const pendingReview = await c.env.DB.prepare("SELECT COUNT(*) as count FROM orders WHERE status = 'PENDING_REVIEW'").first()
    const inProduction = await c.env.DB.prepare("SELECT COUNT(*) as count FROM orders WHERE status = 'IN_PRODUCTION'").first()
    const completed = await c.env.DB.prepare("SELECT COUNT(*) as count FROM orders WHERE status = 'COMPLETED'").first()

    return c.json({
      success: true,
      data: {
        total_orders: totalOrders?.count || 0,
        pending_review: pendingReview?.count || 0,
        in_production: inProduction?.count || 0,
        completed: completed?.count || 0,
      },
    })
  } catch (error) {
    console.error('Stats error:', error)
    return c.json({ error: 'Failed to fetch stats' }, 500)
  }
})

// Get all orders
adminRoutes.get('/orders', async (c) => {
  try {
    const { page = '1', limit = '10', status, search, sort = 'created_at', order = 'desc' } = c.req.query()

    const pageNum = parseInt(page)
    const limitNum = parseInt(limit)
    const offset = (pageNum - 1) * limitNum

    let query = 'SELECT * FROM orders'
    let countQuery = 'SELECT COUNT(*) as count FROM orders'
    const conditions: string[] = []
    const params: any[] = []

    if (status) {
      conditions.push('status = ?')
      params.push(status)
    }

    if (search) {
      conditions.push('(order_number LIKE ? OR client_name LIKE ? OR client_email LIKE ?)')
      params.push(`%${search}%`, `%${search}%`, `%${search}%`)
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ')
      countQuery += ' WHERE ' + conditions.join(' AND ')
    }

    query += ` ORDER BY ${sort} ${order.toUpperCase()} LIMIT ? OFFSET ?`

    const orders = await c.env.DB.prepare(query).bind(...params, limitNum, offset).all()
    const total = await c.env.DB.prepare(countQuery).bind(...params).first()

    return c.json({
      success: true,
      data: orders.results,
      total: total?.count || 0,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil((total?.count as number || 0) / limitNum),
    })
  } catch (error) {
    console.error('Get orders error:', error)
    return c.json({ error: 'Failed to fetch orders' }, 500)
  }
})

// Get single order with details
adminRoutes.get('/orders/:orderId', async (c) => {
  try {
    const orderId = c.req.param('orderId')

    const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first()

    if (!order) {
      return c.json({ error: 'Order not found' }, 404)
    }

    // Get related data
    const files = await c.env.DB.prepare('SELECT * FROM order_files WHERE order_id = ? ORDER BY created_at DESC').bind(orderId).all()
    const messages = await c.env.DB.prepare('SELECT * FROM order_messages WHERE order_id = ? ORDER BY created_at ASC').bind(orderId).all()
    const statusHistory = await c.env.DB.prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at DESC').bind(orderId).all()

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
    console.error('Get order error:', error)
    return c.json({ error: 'Failed to fetch order' }, 500)
  }
})

// Update order status
adminRoutes.patch('/orders/:orderId/status', async (c) => {
  try {
    const orderId = c.req.param('orderId')
    const user = c.get('user')
    const { status, notes } = await c.req.json()

    if (!status) {
      return c.json({ error: 'Status is required' }, 400)
    }

    // Get order before update
    const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first()

    if (!order) {
      return c.json({ error: 'Order not found' }, 404)
    }

    // Update order
    await c.env.DB.prepare(
      'UPDATE orders SET status = ?, updated_at = datetime("now") WHERE id = ?'
    ).bind(status, orderId).run()

    // Add status history
    await c.env.DB.prepare(`
      INSERT INTO order_status_history (id, order_id, status, changed_by, notes)
      VALUES (?, ?, ?, ?, ?)
    `).bind(generateId(), orderId, status, user.email, notes || null).run()

    // Send email notification for important status changes
    if (NOTIFY_STATUSES.includes(status)) {
      try {
        await sendStatusUpdateEmail(c.env, {
          to: order.client_email as string,
          name: order.client_name as string,
          orderNumber: order.order_number as string,
          status,
          statusLabel: STATUS_LABELS[status] || status,
        })
      } catch (e) {
        console.error('Failed to send status update email:', e)
      }
    }

    const updatedOrder = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first()

    return c.json({
      success: true,
      data: updatedOrder,
    })
  } catch (error) {
    console.error('Update status error:', error)
    return c.json({ error: 'Failed to update status' }, 500)
  }
})

// Approve order and send payment link
adminRoutes.post('/orders/:orderId/approve', async (c) => {
  try {
    const orderId = c.req.param('orderId')
    const user = c.get('user')

    const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first()

    if (!order) {
      return c.json({ error: 'Order not found' }, 404)
    }

    // Generate payment link
    let paymentLink = ''
    try {
      paymentLink = await createCheckoutLink(c.env, {
        orderId: order.id as string,
        orderNumber: order.order_number as string,
        email: order.client_email as string,
        name: order.client_name as string,
      })
    } catch (e) {
      console.error('Failed to create checkout link:', e)
      // Continue without payment link for now
      paymentLink = `${c.env.APP_URL}/pay/${orderId}`
    }

    // Update order
    await c.env.DB.prepare(`
      UPDATE orders
      SET status = 'AWAITING_PAYMENT', payment_link = ?, updated_at = datetime('now')
      WHERE id = ?
    `).bind(paymentLink, orderId).run()

    // Add status history
    await c.env.DB.prepare(`
      INSERT INTO order_status_history (id, order_id, status, changed_by, notes)
      VALUES (?, ?, ?, ?, ?)
    `).bind(generateId(), orderId, 'AWAITING_PAYMENT', user.email, 'Order approved, payment link sent').run()

    // Send email with payment link
    try {
      await sendPaymentLinkEmail(c.env, {
        to: order.client_email as string,
        name: order.client_name as string,
        orderNumber: order.order_number as string,
        paymentLink,
      })
    } catch (e) {
      console.error('Failed to send payment email:', e)
    }

    const updatedOrder = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first()

    return c.json({
      success: true,
      data: updatedOrder,
    })
  } catch (error) {
    console.error('Approve order error:', error)
    return c.json({ error: 'Failed to approve order' }, 500)
  }
})

// Update order details (estimated delivery, assigned to)
adminRoutes.patch('/orders/:orderId', async (c) => {
  try {
    const orderId = c.req.param('orderId')
    const updates = await c.req.json()

    const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first()

    if (!order) {
      return c.json({ error: 'Order not found' }, 404)
    }

    // Build update query dynamically
    const allowedFields = ['estimated_delivery', 'assigned_to', 'notes']
    const setClauses: string[] = []
    const values: any[] = []

    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        setClauses.push(`${field} = ?`)
        values.push(updates[field] || null)
      }
    }

    if (setClauses.length === 0) {
      return c.json({ error: 'No valid fields to update' }, 400)
    }

    setClauses.push('updated_at = datetime("now")')
    values.push(orderId)

    await c.env.DB.prepare(
      `UPDATE orders SET ${setClauses.join(', ')} WHERE id = ?`
    ).bind(...values).run()

    const updatedOrder = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first()

    return c.json({
      success: true,
      data: updatedOrder,
    })
  } catch (error) {
    console.error('Update order error:', error)
    return c.json({ error: 'Failed to update order' }, 500)
  }
})

// Get team members (admin users) for assignment dropdown
adminRoutes.get('/team', async (c) => {
  try {
    const admins = await c.env.DB.prepare(
      'SELECT id, name, email FROM users WHERE role = ?'
    ).bind('admin').all()

    return c.json({
      success: true,
      data: admins.results,
    })
  } catch (error) {
    console.error('Get team error:', error)
    return c.json({ error: 'Failed to fetch team' }, 500)
  }
})

// Send message to client
adminRoutes.post('/orders/:orderId/messages', async (c) => {
  try {
    const orderId = c.req.param('orderId')
    const user = c.get('user')
    const { message } = await c.req.json()

    if (!message) {
      return c.json({ error: 'Message is required' }, 400)
    }

    const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first()

    if (!order) {
      return c.json({ error: 'Order not found' }, 404)
    }

    // Create message
    const messageId = generateId()
    await c.env.DB.prepare(`
      INSERT INTO order_messages (id, order_id, sender_id, sender_name, sender_role, message)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(messageId, orderId, user.sub, user.name, 'admin', message).run()

    // Send email notification
    try {
      await sendMessageNotificationEmail(c.env, {
        to: order.client_email as string,
        name: order.client_name as string,
        orderNumber: order.order_number as string,
        message,
      })
    } catch (e) {
      console.error('Failed to send message notification:', e)
    }

    return c.json({
      success: true,
      data: { id: messageId },
    })
  } catch (error) {
    console.error('Send message error:', error)
    return c.json({ error: 'Failed to send message' }, 500)
  }
})
