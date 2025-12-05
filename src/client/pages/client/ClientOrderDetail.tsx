import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Calendar,
  Package,
  MessageSquare,
  Send,
  Download,
  FileImage,
  CreditCard,
  ExternalLink,
  Clock
} from 'lucide-react'
import { api } from '../../lib/api'
import { OrderWithDetails } from '../../../shared/types'
import { formatDateTime, getStatusLabel, getStatusColor } from '../../lib/utils'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Textarea from '../../components/ui/Textarea'
import OrderTimeline from '../../components/ui/OrderTimeline'

export default function ClientOrderDetail() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const [order, setOrder] = useState<OrderWithDetails | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [isSending, setIsSending] = useState(false)

  useEffect(() => {
    fetchOrder()
  }, [orderId])

  async function fetchOrder() {
    try {
      const response = await api.get(`/api/client/orders/${orderId}`)
      if (response.ok) {
        const data = await response.json() as { data: OrderWithDetails }
        setOrder(data.data)
      }
    } catch (error) {
      console.error('Failed to fetch order:', error)
    } finally {
      setIsLoading(false)
    }
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault()
    if (!message.trim()) return

    setIsSending(true)
    try {
      const response = await api.post(`/api/client/orders/${orderId}/messages`, {
        message: message.trim(),
      })
      if (response.ok) {
        setMessage('')
        fetchOrder()
      }
    } catch (error) {
      console.error('Failed to send message:', error)
    } finally {
      setIsSending(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (!order) {
    return (
      <div className="text-center py-12">
        <p className="text-surface-500">Order not found</p>
        <Button variant="ghost" onClick={() => navigate('/dashboard')} className="mt-4">
          Back to Dashboard
        </Button>
      </div>
    )
  }

  const draftFiles = order.files?.filter((f) => f.file_type === 'draft') || []
  const finalFiles = order.files?.filter((f) => f.file_type === 'final') || []

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/dashboard')}
          className="p-2 rounded-lg text-surface-600 hover:bg-surface-100"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-surface-900">{order.order_number}</h1>
            <Badge variant={getStatusColor(order.status) as any}>
              {getStatusLabel(order.status)}
            </Badge>
          </div>
          <p className="text-surface-600 capitalize">
            {order.product_type.replace(/_/g, ' ')}
          </p>
        </div>
      </div>

      {/* Payment Banner */}
      {order.status === 'AWAITING_PAYMENT' && order.payment_link && (
        <div className="card bg-gradient-to-r from-brand-600 to-brand-700 text-white">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/10 rounded-lg">
              <CreditCard className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h2 className="font-semibold">Payment Required</h2>
              <p className="text-brand-100 text-sm">
                Your project has been approved! Complete payment to begin production.
              </p>
            </div>
            <Button
              asChild
              className="bg-white text-brand-600 hover:bg-brand-50"
            >
              <a href={order.payment_link} target="_blank" rel="noopener noreferrer">
                Pay Now
                <ExternalLink className="w-4 h-4" />
              </a>
            </Button>
          </div>
        </div>
      )}

      {/* Progress Tracker */}
      <div className="card">
        <h2 className="text-lg font-semibold text-surface-900 mb-6">Project Progress</h2>
        <OrderTimeline
          currentStatus={order.status}
          statusHistory={order.status_history}
          orientation="horizontal"
        />
        <div className="relative">
          {/* Progress line */}
          <div className="absolute top-4 left-0 right-0 h-1 bg-surface-200 rounded">
            <div
              className="h-full bg-brand-600 rounded transition-all duration-500"
              style={{
                width: `${Math.max(0, (currentStageIndex / (stages.length - 1)) * 100)}%`,
              }}
            />
          </div>

          {/* Stage dots */}
          <div className="relative flex justify-between">
            {stages.map((stage, index) => {
              const isCompleted = index < currentStageIndex
              const isCurrent = index === currentStageIndex

              return (
                <div key={stage.key} className="flex flex-col items-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                      isCompleted
                        ? 'bg-brand-600 text-white'
                        : isCurrent
                        ? 'bg-brand-600 text-white ring-4 ring-brand-100'
                        : 'bg-surface-200 text-surface-400'
                    }`}
                  >
                    {isCompleted ? (
                      <CheckCircle className="w-4 h-4" />
                    ) : isCurrent ? (
                      <Clock className="w-4 h-4" />
                    ) : (
                      <span className="text-xs">{index + 1}</span>
                    )}
                  </div>
                  <span
                    className={`mt-2 text-xs font-medium ${
                      isCurrent ? 'text-brand-600' : 'text-surface-500'
                    }`}
                  >
                    {stage.label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Order Details */}
          <div className="card">
            <h2 className="text-lg font-semibold text-surface-900 mb-4">Order Details</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="flex items-center gap-3">
                <Package className="w-5 h-5 text-surface-400" />
                <div>
                  <p className="text-sm text-surface-500">Product Type</p>
                  <p className="font-medium text-surface-900 capitalize">
                    {order.product_type.replace(/_/g, ' ')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Calendar className="w-5 h-5 text-surface-400" />
                <div>
                  <p className="text-sm text-surface-500">Submitted</p>
                  <p className="font-medium text-surface-900">{formatDateTime(order.created_at)}</p>
                </div>
              </div>
              {order.estimated_delivery && (
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-surface-400" />
                  <div>
                    <p className="text-sm text-surface-500">Estimated Delivery</p>
                    <p className="font-medium text-surface-900">
                      {new Date(order.estimated_delivery).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </p>
                  </div>
                </div>
              )}
            </div>
            {order.notes && (
              <div className="mt-4 pt-4 border-t border-surface-200">
                <p className="text-sm text-surface-500 mb-1">Your Notes</p>
                <p className="text-surface-700">{order.notes}</p>
              </div>
            )}
          </div>

          {/* Deliverables */}
          {(draftFiles.length > 0 || finalFiles.length > 0) && (
            <div className="card">
              <h2 className="text-lg font-semibold text-surface-900 mb-4">Files</h2>

              {draftFiles.length > 0 && (
                <div className="mb-4">
                  <h3 className="text-sm font-medium text-surface-700 mb-2">Draft Files</h3>
                  <p className="text-sm text-surface-500 mb-3">
                    Review these drafts and let us know if you'd like any changes.
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {draftFiles.map((file) => (
                      <a
                        key={file.id}
                        href={file.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3 bg-yellow-50 rounded-lg hover:bg-yellow-100 transition-colors"
                      >
                        <FileImage className="w-6 h-6 text-yellow-600" />
                        <span className="flex-1 text-sm text-surface-700 truncate">{file.file_name}</span>
                        <Download className="w-4 h-4 text-surface-400" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {finalFiles.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-surface-700 mb-2">Final Deliverables</h3>
                  <p className="text-sm text-surface-500 mb-3">
                    Your completed files are ready for download.
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {finalFiles.map((file) => (
                      <a
                        key={file.id}
                        href={file.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3 bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
                      >
                        <FileImage className="w-6 h-6 text-green-600" />
                        <span className="flex-1 text-sm text-surface-700 truncate">{file.file_name}</span>
                        <Download className="w-4 h-4 text-surface-400" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Messages */}
          <div className="card">
            <h2 className="text-lg font-semibold text-surface-900 mb-4">Messages</h2>

            {order.messages?.length === 0 ? (
              <p className="text-surface-500 text-center py-4">No messages yet</p>
            ) : (
              <div className="space-y-4 mb-4">
                {order.messages?.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-4 rounded-lg ${
                      msg.sender_role === 'client' ? 'bg-brand-50 ml-4' : 'bg-surface-50 mr-4'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-medium text-surface-900">
                        {msg.sender_role === 'admin' ? 'ModelsMAGIX Team' : 'You'}
                      </span>
                      <span className="text-xs text-surface-500">{formatDateTime(msg.created_at)}</span>
                    </div>
                    <p className="text-surface-700">{msg.message}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Reply Form */}
            {order.status !== 'COMPLETED' && order.status !== 'CANCELLED' && (
              <form onSubmit={sendMessage} className="flex gap-3">
                <div className="flex-1">
                  <Textarea
                    placeholder="Type your message..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={2}
                  />
                </div>
                <Button type="submit" isLoading={isSending} disabled={!message.trim()}>
                  <Send className="w-4 h-4" />
                </Button>
              </form>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Estimated Delivery Banner */}
          {order.estimated_delivery && order.status !== 'COMPLETED' && order.status !== 'CANCELLED' && (
            <div className="card bg-brand-50 border-brand-200">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-brand-100 rounded-lg">
                  <Clock className="w-5 h-5 text-brand-600" />
                </div>
                <div>
                  <p className="text-sm text-brand-700">Estimated Delivery</p>
                  <p className="font-semibold text-brand-900">
                    {new Date(order.estimated_delivery).toLocaleDateString('en-US', {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Need Help */}
          <div className="card bg-surface-50 border-0">
            <MessageSquare className="w-8 h-8 text-brand-600 mb-3" />
            <h3 className="font-semibold text-surface-900 mb-1">Need Help?</h3>
            <p className="text-sm text-surface-600 mb-4">
              Have questions about your project? Send us a message and we'll get back to you soon.
            </p>
          </div>

          {/* Status History */}
          {order.status_history && order.status_history.length > 0 && (
            <div className="card">
              <h2 className="text-lg font-semibold text-surface-900 mb-4">Activity</h2>
              <div className="space-y-3">
                {order.status_history.slice(0, 5).map((history, index) => (
                  <div key={history.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div className="w-2 h-2 rounded-full bg-brand-600" />
                      {index < Math.min(order.status_history.length, 5) - 1 && (
                        <div className="w-0.5 flex-1 bg-surface-200" />
                      )}
                    </div>
                    <div className="pb-3">
                      <p className="text-sm font-medium text-surface-900">
                        {getStatusLabel(history.status)}
                      </p>
                      <p className="text-xs text-surface-500">{formatDateTime(history.created_at)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
