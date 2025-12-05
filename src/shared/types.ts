// Order status enum
export type OrderStatus =
  | 'PENDING_REVIEW'
  | 'AWAITING_CLIENT_INFO'
  | 'APPROVED'
  | 'AWAITING_PAYMENT'
  | 'IN_PRODUCTION'
  | 'REVIEWING_DRAFTS'
  | 'FINAL_DELIVERY'
  | 'COMPLETED'
  | 'CANCELLED'

// Product types offered
export type ProductType =
  | 'lifestyle_photography'
  | 'product_photography'
  | 'model_photography'
  | 'brand_content'
  | 'social_media_content'
  | 'other'

// File types
export type FileType = 'reference' | 'draft' | 'final' | 'other'

// User types
export interface User {
  id: string
  email: string
  name: string
  phone?: string
  role: 'admin' | 'client'
  created_at: string
  updated_at: string
}

// Order types
export interface Order {
  id: string
  order_number: string
  client_id?: string
  client_name: string
  client_email: string
  client_phone?: string
  product_type: ProductType
  notes?: string
  status: OrderStatus
  payment_link?: string
  payment_id?: string
  payment_status?: string
  assigned_to?: string
  estimated_delivery?: string
  created_at: string
  updated_at: string
}

export interface OrderWithDetails extends Order {
  files: OrderFile[]
  messages: OrderMessage[]
  status_history: OrderStatusHistory[]
}

// Order files
export interface OrderFile {
  id: string
  order_id: string
  file_type: FileType
  file_name: string
  file_url: string
  file_size?: number
  uploaded_by: string
  created_at: string
}

// Order messages
export interface OrderMessage {
  id: string
  order_id: string
  sender_id: string
  sender_name: string
  sender_role: 'admin' | 'client'
  message: string
  created_at: string
}

// Order status history
export interface OrderStatusHistory {
  id: string
  order_id: string
  status: OrderStatus
  changed_by: string
  notes?: string
  created_at: string
}

// Payment types
export interface Payment {
  id: string
  order_id: string
  lemon_squeezy_id: string
  amount: number
  currency: string
  status: 'pending' | 'completed' | 'failed' | 'refunded'
  checkout_url?: string
  created_at: string
  updated_at: string
}

// API Response types
export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

// Form types
export interface JobRequestForm {
  name: string
  email: string
  phone?: string
  product_type: ProductType
  notes?: string
  reference_files?: File[]
}

export interface LoginForm {
  email: string
  password: string
}
