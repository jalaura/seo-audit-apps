import { Hono } from 'hono'
import { Env } from '../index'
import { authMiddleware } from '../middleware/auth'
import { generateId } from '../lib/utils'

export const fileRoutes = new Hono<{ Bindings: Env }>()

// Upload file (requires auth)
fileRoutes.post('/upload', authMiddleware, async (c) => {
  try {
    const user = c.get('user')
    const formData = await c.req.formData()

    const file = formData.get('file') as File
    const orderId = formData.get('order_id') as string
    const fileType = formData.get('file_type') as string || 'other'

    if (!file || !orderId) {
      return c.json({ error: 'File and order_id are required' }, 400)
    }

    // Verify user has access to this order
    let order
    if (user.role === 'admin') {
      order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first()
    } else {
      order = await c.env.DB.prepare(
        'SELECT * FROM orders WHERE id = ? AND (client_id = ? OR client_email = ?)'
      ).bind(orderId, user.sub, user.email).first()
    }

    if (!order) {
      return c.json({ error: 'Order not found or access denied' }, 404)
    }

    // For now, we'll store a placeholder URL
    // In production, you would upload to R2 or another storage service
    const fileId = generateId()
    const fileUrl = `https://storage.modelsmagix.com/files/${orderId}/${fileId}/${file.name}`

    // Create file record
    await c.env.DB.prepare(`
      INSERT INTO order_files (id, order_id, file_type, file_name, file_url, file_size, uploaded_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(
      fileId,
      orderId,
      fileType,
      file.name,
      fileUrl,
      file.size,
      user.email
    ).run()

    return c.json({
      success: true,
      data: {
        id: fileId,
        file_name: file.name,
        file_url: fileUrl,
        file_type: fileType,
      },
    })
  } catch (error) {
    console.error('File upload error:', error)
    return c.json({ error: 'Failed to upload file' }, 500)
  }
})

// Get files for an order
fileRoutes.get('/order/:orderId', authMiddleware, async (c) => {
  try {
    const user = c.get('user')
    const orderId = c.req.param('orderId')

    // Verify user has access to this order
    let order
    if (user.role === 'admin') {
      order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first()
    } else {
      order = await c.env.DB.prepare(
        'SELECT * FROM orders WHERE id = ? AND (client_id = ? OR client_email = ?)'
      ).bind(orderId, user.sub, user.email).first()
    }

    if (!order) {
      return c.json({ error: 'Order not found or access denied' }, 404)
    }

    const files = await c.env.DB.prepare(
      'SELECT * FROM order_files WHERE order_id = ? ORDER BY created_at DESC'
    ).bind(orderId).all()

    return c.json({
      success: true,
      data: files.results,
    })
  } catch (error) {
    console.error('Get files error:', error)
    return c.json({ error: 'Failed to fetch files' }, 500)
  }
})

// Delete file
fileRoutes.delete('/:fileId', authMiddleware, async (c) => {
  try {
    const user = c.get('user')
    const fileId = c.req.param('fileId')

    // Only admins can delete files
    if (user.role !== 'admin') {
      return c.json({ error: 'Forbidden' }, 403)
    }

    await c.env.DB.prepare('DELETE FROM order_files WHERE id = ?').bind(fileId).run()

    return c.json({
      success: true,
      message: 'File deleted',
    })
  } catch (error) {
    console.error('Delete file error:', error)
    return c.json({ error: 'Failed to delete file' }, 500)
  }
})
