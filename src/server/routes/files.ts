import { Hono } from 'hono'
import { Env } from '../index'
import { authMiddleware } from '../middleware/auth'
import { generateId } from '../lib/utils'

export const fileRoutes = new Hono<{ Bindings: Env }>()

// Allowed file types
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
const ALLOWED_DOCUMENT_TYPES = ['application/pdf', 'application/zip', 'application/x-zip-compressed']
const ALLOWED_TYPES = [...ALLOWED_IMAGE_TYPES, ...ALLOWED_DOCUMENT_TYPES]
const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50MB

// Sanitize filename for storage
function sanitizeFilename(filename: string): string {
  return filename
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .replace(/_{2,}/g, '_')
    .toLowerCase()
}

// Get file extension
function getExtension(filename: string): string {
  const parts = filename.split('.')
  return parts.length > 1 ? parts.pop()!.toLowerCase() : ''
}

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

    // Validate file type
    if (!ALLOWED_TYPES.includes(file.type)) {
      return c.json({
        error: 'Invalid file type. Allowed: JPEG, PNG, GIF, WebP, PDF, ZIP'
      }, 400)
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return c.json({ error: 'File too large. Maximum size is 50MB' }, 400)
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

    // Generate unique file ID and path
    const fileId = generateId()
    const extension = getExtension(file.name)
    const sanitizedName = sanitizeFilename(file.name)
    const r2Key = `orders/${orderId}/${fileType}/${fileId}${extension ? '.' + extension : ''}`

    // Upload to R2
    const arrayBuffer = await file.arrayBuffer()
    await c.env.FILES_BUCKET.put(r2Key, arrayBuffer, {
      httpMetadata: {
        contentType: file.type,
      },
      customMetadata: {
        originalName: file.name,
        uploadedBy: user.email,
        orderId: orderId,
        fileType: fileType,
      },
    })

    // Generate the file URL (will be served through our download endpoint)
    const fileUrl = `/api/files/download/${fileId}`

    // Create file record in database
    await c.env.DB.prepare(`
      INSERT INTO order_files (id, order_id, file_type, file_name, file_url, file_size, uploaded_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(
      fileId,
      orderId,
      fileType,
      file.name,
      r2Key, // Store the R2 key, not the public URL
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
        file_size: file.size,
      },
    })
  } catch (error) {
    console.error('File upload error:', error)
    return c.json({ error: 'Failed to upload file' }, 500)
  }
})

// Download file (requires auth)
fileRoutes.get('/download/:fileId', authMiddleware, async (c) => {
  try {
    const user = c.get('user')
    const fileId = c.req.param('fileId')

    // Get file record
    const fileRecord = await c.env.DB.prepare(
      'SELECT * FROM order_files WHERE id = ?'
    ).bind(fileId).first()

    if (!fileRecord) {
      return c.json({ error: 'File not found' }, 404)
    }

    // Verify user has access to this order
    const orderId = fileRecord.order_id as string
    let order
    if (user.role === 'admin') {
      order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first()
    } else {
      order = await c.env.DB.prepare(
        'SELECT * FROM orders WHERE id = ? AND (client_id = ? OR client_email = ?)'
      ).bind(orderId, user.sub, user.email).first()
    }

    if (!order) {
      return c.json({ error: 'Access denied' }, 403)
    }

    // Get file from R2
    const r2Key = fileRecord.file_url as string
    const r2Object = await c.env.FILES_BUCKET.get(r2Key)

    if (!r2Object) {
      return c.json({ error: 'File not found in storage' }, 404)
    }

    // Return the file
    const headers = new Headers()
    headers.set('Content-Type', r2Object.httpMetadata?.contentType || 'application/octet-stream')
    headers.set('Content-Disposition', `inline; filename="${fileRecord.file_name}"`)
    headers.set('Cache-Control', 'private, max-age=3600')

    return new Response(r2Object.body, { headers })
  } catch (error) {
    console.error('File download error:', error)
    return c.json({ error: 'Failed to download file' }, 500)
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
      'SELECT id, order_id, file_type, file_name, file_size, uploaded_by, created_at FROM order_files WHERE order_id = ? ORDER BY created_at DESC'
    ).bind(orderId).all()

    // Map files to include download URLs instead of R2 keys
    const filesWithUrls = files.results.map((file: any) => ({
      ...file,
      file_url: `/api/files/download/${file.id}`,
    }))

    return c.json({
      success: true,
      data: filesWithUrls,
    })
  } catch (error) {
    console.error('Get files error:', error)
    return c.json({ error: 'Failed to fetch files' }, 500)
  }
})

// Delete file (admin only)
fileRoutes.delete('/:fileId', authMiddleware, async (c) => {
  try {
    const user = c.get('user')
    const fileId = c.req.param('fileId')

    // Only admins can delete files
    if (user.role !== 'admin') {
      return c.json({ error: 'Forbidden' }, 403)
    }

    // Get file record to find R2 key
    const fileRecord = await c.env.DB.prepare(
      'SELECT * FROM order_files WHERE id = ?'
    ).bind(fileId).first()

    if (!fileRecord) {
      return c.json({ error: 'File not found' }, 404)
    }

    // Delete from R2
    const r2Key = fileRecord.file_url as string
    await c.env.FILES_BUCKET.delete(r2Key)

    // Delete from database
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

// Public upload endpoint for initial job request (no auth required)
// This creates a temporary upload that gets linked to the order later
fileRoutes.post('/upload-public', async (c) => {
  try {
    const formData = await c.req.formData()
    const file = formData.get('file') as File
    const tempOrderId = formData.get('temp_order_id') as string || generateId()

    if (!file) {
      return c.json({ error: 'File is required' }, 400)
    }

    // Validate file type (only images for public uploads)
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return c.json({
        error: 'Invalid file type. Allowed: JPEG, PNG, GIF, WebP'
      }, 400)
    }

    // Smaller size limit for public uploads
    const PUBLIC_MAX_SIZE = 10 * 1024 * 1024 // 10MB
    if (file.size > PUBLIC_MAX_SIZE) {
      return c.json({ error: 'File too large. Maximum size is 10MB' }, 400)
    }

    const fileId = generateId()
    const extension = getExtension(file.name)
    const r2Key = `temp/${tempOrderId}/${fileId}${extension ? '.' + extension : ''}`

    // Upload to R2 with temporary flag
    const arrayBuffer = await file.arrayBuffer()
    await c.env.FILES_BUCKET.put(r2Key, arrayBuffer, {
      httpMetadata: {
        contentType: file.type,
      },
      customMetadata: {
        originalName: file.name,
        tempOrderId: tempOrderId,
        isTemp: 'true',
      },
    })

    return c.json({
      success: true,
      data: {
        id: fileId,
        file_name: file.name,
        temp_order_id: tempOrderId,
        r2_key: r2Key,
      },
    })
  } catch (error) {
    console.error('Public upload error:', error)
    return c.json({ error: 'Failed to upload file' }, 500)
  }
})

// Link temporary files to an order (called after order creation)
fileRoutes.post('/link-temp-files', async (c) => {
  try {
    const { order_id, temp_order_id, file_keys } = await c.req.json()

    if (!order_id || !file_keys || !Array.isArray(file_keys)) {
      return c.json({ error: 'order_id and file_keys are required' }, 400)
    }

    const linkedFiles = []

    for (const tempKey of file_keys) {
      // Get the temp file from R2
      const tempObject = await c.env.FILES_BUCKET.get(tempKey)
      if (!tempObject) continue

      const fileId = generateId()
      const originalName = tempObject.customMetadata?.originalName || 'file'
      const extension = getExtension(originalName)
      const newKey = `orders/${order_id}/reference/${fileId}${extension ? '.' + extension : ''}`

      // Copy to new location
      const body = await tempObject.arrayBuffer()
      await c.env.FILES_BUCKET.put(newKey, body, {
        httpMetadata: tempObject.httpMetadata,
        customMetadata: {
          originalName,
          orderId: order_id,
          fileType: 'reference',
        },
      })

      // Create database record
      await c.env.DB.prepare(`
        INSERT INTO order_files (id, order_id, file_type, file_name, file_url, file_size, uploaded_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).bind(
        fileId,
        order_id,
        'reference',
        originalName,
        newKey,
        body.byteLength,
        'public'
      ).run()

      // Delete temp file
      await c.env.FILES_BUCKET.delete(tempKey)

      linkedFiles.push({
        id: fileId,
        file_name: originalName,
        file_url: `/api/files/download/${fileId}`,
      })
    }

    return c.json({
      success: true,
      data: linkedFiles,
    })
  } catch (error) {
    console.error('Link temp files error:', error)
    return c.json({ error: 'Failed to link files' }, 500)
  }
})
