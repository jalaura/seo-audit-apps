import { Env } from '../index'

interface EmailOptions {
  to: string
  subject: string
  html: string
  text?: string
}

async function sendEmail(env: Env, options: EmailOptions): Promise<void> {
  const { to, subject, html, text } = options

  // Use Resend if configured
  if (env.RESEND_API_KEY) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${env.RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: env.FROM_EMAIL || 'ModelsMAGIX <noreply@modelsmagix.com>',
        to,
        subject,
        html,
        text,
      }),
    })

    if (!response.ok) {
      const error = await response.text()
      console.error('Resend API error:', error)
      throw new Error('Failed to send email')
    }

    return
  }

  // Log email in development
  console.log('Email would be sent:', { to, subject })
}

export async function sendPaymentLinkEmail(env: Env, data: {
  to: string
  name: string
  orderNumber: string
  paymentLink: string
}): Promise<void> {
  const { to, name, orderNumber, paymentLink } = data

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #d946ef; margin: 0;">ModelsMAGIX</h1>
      </div>

      <h2 style="color: #1a1a1a;">Your Project is Approved! 🎉</h2>

      <p>Hi ${name},</p>

      <p>Great news! Your project request <strong>#${orderNumber}</strong> has been reviewed and approved by our team.</p>

      <p>To proceed with your project, please complete your payment:</p>

      <div style="text-align: center; margin: 30px 0;">
        <a href="${paymentLink}" style="display: inline-block; background-color: #d946ef; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600;">Complete Payment</a>
      </div>

      <p>Once payment is complete, you'll receive:</p>
      <ul>
        <li>Access to your client dashboard</li>
        <li>Real-time project status updates</li>
        <li>Direct communication with our team</li>
      </ul>

      <p>If you have any questions, simply reply to this email.</p>

      <p>Best regards,<br>The ModelsMAGIX Team</p>

      <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
      <p style="font-size: 12px; color: #666;">
        This email was sent to ${to} regarding order #${orderNumber}.
      </p>
    </body>
    </html>
  `

  await sendEmail(env, {
    to,
    subject: `Your Project #${orderNumber} is Approved - Complete Payment`,
    html,
    text: `Hi ${name}, Your project #${orderNumber} has been approved! Complete payment here: ${paymentLink}`,
  })
}

export async function sendWelcomeEmail(env: Env, data: {
  to: string
  name: string
  orderNumber: string
  email: string
  setupUrl: string
}): Promise<void> {
  const { to, name, orderNumber, email, setupUrl } = data

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #d946ef; margin: 0;">ModelsMAGIX</h1>
      </div>

      <h2 style="color: #1a1a1a;">Welcome to Your Client Dashboard! 🎉</h2>

      <p>Hi ${name},</p>

      <p>Thank you for your payment! Your order <strong>#${orderNumber}</strong> is now in production.</p>

      <p>We've created your client account. Click the button below to set up your password and access your dashboard:</p>

      <div style="text-align: center; margin: 30px 0;">
        <a href="${setupUrl}" style="display: inline-block; background-color: #d946ef; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600;">Set Up Your Password</a>
      </div>

      <p style="font-size: 12px; color: #666;">This link will expire in 24 hours. Your account email: ${email}</p>

      <p>In your dashboard, you can:</p>
      <ul>
        <li>Track your project status</li>
        <li>View and download deliverables</li>
        <li>Communicate with our team</li>
        <li>Start new projects</li>
      </ul>

      <p>If you have any questions, simply reply to this email.</p>

      <p>Best regards,<br>The ModelsMAGIX Team</p>

      <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
      <p style="font-size: 12px; color: #666;">
        This email was sent to ${to} regarding order #${orderNumber}.
      </p>
    </body>
    </html>
  `

  await sendEmail(env, {
    to,
    subject: `Welcome to ModelsMAGIX - Set Up Your Password`,
    html,
    text: `Hi ${name}, Welcome to ModelsMAGIX! Your order #${orderNumber} is in production. Set up your password: ${setupUrl}`,
  })
}

export async function sendPasswordResetEmail(env: Env, data: {
  to: string
  name: string
  resetUrl: string
}): Promise<void> {
  const { to, name, resetUrl } = data

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #d946ef; margin: 0;">ModelsMAGIX</h1>
      </div>

      <h2 style="color: #1a1a1a;">Reset Your Password</h2>

      <p>Hi ${name},</p>

      <p>We received a request to reset your password. Click the button below to create a new password:</p>

      <div style="text-align: center; margin: 30px 0;">
        <a href="${resetUrl}" style="display: inline-block; background-color: #d946ef; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600;">Reset Password</a>
      </div>

      <p>This link will expire in 1 hour.</p>

      <p>If you didn't request this password reset, you can safely ignore this email. Your password will not be changed.</p>

      <p>Best regards,<br>The ModelsMAGIX Team</p>

      <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
      <p style="font-size: 12px; color: #666;">
        This email was sent to ${to}. If you didn't request a password reset, please ignore this email.
      </p>
    </body>
    </html>
  `

  await sendEmail(env, {
    to,
    subject: 'Reset Your ModelsMAGIX Password',
    html,
    text: `Hi ${name}, Reset your ModelsMAGIX password: ${resetUrl}. This link expires in 1 hour.`,
  })
}

export async function sendMessageNotificationEmail(env: Env, data: {
  to: string
  name: string
  orderNumber: string
  message: string
}): Promise<void> {
  const { to, name, orderNumber, message } = data
  const dashboardUrl = `${env.APP_URL}/dashboard`

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #d946ef; margin: 0;">ModelsMAGIX</h1>
      </div>

      <h2 style="color: #1a1a1a;">New Message on Order #${orderNumber}</h2>

      <p>Hi ${name},</p>

      <p>You have a new message from our team regarding your order:</p>

      <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #d946ef;">
        <p style="margin: 0; white-space: pre-wrap;">${message}</p>
      </div>

      <div style="text-align: center; margin: 30px 0;">
        <a href="${dashboardUrl}" style="display: inline-block; background-color: #d946ef; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600;">View in Dashboard</a>
      </div>

      <p>Best regards,<br>The ModelsMAGIX Team</p>

      <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
      <p style="font-size: 12px; color: #666;">
        This email was sent to ${to} regarding order #${orderNumber}.
      </p>
    </body>
    </html>
  `

  await sendEmail(env, {
    to,
    subject: `New Message on Order #${orderNumber}`,
    html,
    text: `Hi ${name}, You have a new message on order #${orderNumber}: ${message}`,
  })
}

export async function sendStatusUpdateEmail(env: Env, data: {
  to: string
  name: string
  orderNumber: string
  status: string
  statusLabel: string
}): Promise<void> {
  const { to, name, orderNumber, statusLabel } = data
  const dashboardUrl = `${env.APP_URL}/dashboard`

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #d946ef; margin: 0;">ModelsMAGIX</h1>
      </div>

      <h2 style="color: #1a1a1a;">Order Status Update</h2>

      <p>Hi ${name},</p>

      <p>Your order <strong>#${orderNumber}</strong> status has been updated:</p>

      <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center;">
        <p style="margin: 0; font-size: 18px; font-weight: 600; color: #d946ef;">${statusLabel}</p>
      </div>

      <div style="text-align: center; margin: 30px 0;">
        <a href="${dashboardUrl}" style="display: inline-block; background-color: #d946ef; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600;">View Details</a>
      </div>

      <p>Best regards,<br>The ModelsMAGIX Team</p>

      <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
      <p style="font-size: 12px; color: #666;">
        This email was sent to ${to} regarding order #${orderNumber}.
      </p>
    </body>
    </html>
  `

  await sendEmail(env, {
    to,
    subject: `Order #${orderNumber} - ${statusLabel}`,
    html,
    text: `Hi ${name}, Your order #${orderNumber} status has been updated to: ${statusLabel}`,
  })
}
