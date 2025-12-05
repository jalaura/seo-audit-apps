import { clsx, type ClassValue } from 'clsx'

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs)
}

export function formatDate(date: string | Date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(date))
}

export function formatDateTime(date: string | Date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(date))
}

export function formatRelativeTime(date: string | Date) {
  const now = new Date()
  const then = new Date(date)
  const diffInSeconds = Math.floor((now.getTime() - then.getTime()) / 1000)

  if (diffInSeconds < 60) {
    return 'just now'
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60)
  if (diffInMinutes < 60) {
    return `${diffInMinutes} min ago`
  }

  const diffInHours = Math.floor(diffInMinutes / 60)
  if (diffInHours < 24) {
    return `${diffInHours}h ago`
  }

  const diffInDays = Math.floor(diffInHours / 24)
  if (diffInDays < 7) {
    return `${diffInDays}d ago`
  }

  return formatDate(date)
}

export function generateOrderNumber() {
  const prefix = 'ORD'
  const timestamp = Date.now().toString(36).toUpperCase()
  const random = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `${prefix}-${timestamp}-${random}`
}

export function getStatusColor(status: string) {
  const colors: Record<string, string> = {
    PENDING_REVIEW: 'badge-pending',
    AWAITING_CLIENT_INFO: 'badge-awaiting',
    APPROVED: 'badge-approved',
    AWAITING_PAYMENT: 'badge-awaiting',
    IN_PRODUCTION: 'badge-in-progress',
    REVIEWING_DRAFTS: 'badge-in-progress',
    FINAL_DELIVERY: 'badge-approved',
    COMPLETED: 'badge-completed',
    CANCELLED: 'bg-red-100 text-red-800',
  }
  return colors[status] || 'badge-pending'
}

export function getStatusLabel(status: string) {
  const labels: Record<string, string> = {
    PENDING_REVIEW: 'Pending Review',
    AWAITING_CLIENT_INFO: 'Awaiting Info',
    APPROVED: 'Approved',
    AWAITING_PAYMENT: 'Awaiting Payment',
    IN_PRODUCTION: 'In Production',
    REVIEWING_DRAFTS: 'Reviewing Drafts',
    FINAL_DELIVERY: 'Final Delivery',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
  }
  return labels[status] || status
}
