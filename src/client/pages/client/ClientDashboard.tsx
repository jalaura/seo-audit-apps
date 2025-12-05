import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Package, Clock, CheckCircle, CreditCard, Plus, ArrowRight } from 'lucide-react'
import { api } from '../../lib/api'
import { Order } from '../../../shared/types'
import { formatRelativeTime, getStatusLabel, getStatusColor } from '../../lib/utils'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'

export default function ClientDashboard() {
  const [orders, setOrders] = useState<Order[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    fetchOrders()
  }, [])

  async function fetchOrders() {
    try {
      const response = await api.get('/api/client/orders')
      if (response.ok) {
        const data = await response.json() as { data?: Order[] }
        setOrders(data.data || [])
      }
    } catch (error) {
      console.error('Failed to fetch orders:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const activeOrders = orders.filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status))
  const completedOrders = orders.filter((o) => o.status === 'COMPLETED')

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-surface-900">My Orders</h1>
          <p className="text-surface-600">Track and manage your projects</p>
        </div>
        <Button asChild>
          <Link to="/dashboard/new-order">
            <Plus className="w-4 h-4" />
            New Order
          </Link>
        </Button>
      </div>

      {orders.length === 0 ? (
        <div className="card text-center py-12">
          <Package className="w-12 h-12 text-surface-300 mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-surface-900 mb-2">No orders yet</h2>
          <p className="text-surface-600 mb-6">Start your first project and bring your vision to life.</p>
          <Button asChild>
            <Link to="/dashboard/new-order">
              <Plus className="w-4 h-4" />
              Start Your First Project
            </Link>
          </Button>
        </div>
      ) : (
        <>
          {/* Active Orders */}
          {activeOrders.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-surface-900 mb-4">Active Orders</h2>
              <div className="grid gap-4">
                {activeOrders.map((order) => (
                  <OrderCard key={order.id} order={order} />
                ))}
              </div>
            </div>
          )}

          {/* Completed Orders */}
          {completedOrders.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-surface-900 mb-4">Completed</h2>
              <div className="grid gap-4">
                {completedOrders.map((order) => (
                  <OrderCard key={order.id} order={order} />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function OrderCard({ order }: { order: Order }) {
  const statusConfig: Record<string, { icon: typeof Clock; color: string }> = {
    PENDING_REVIEW: { icon: Clock, color: 'text-yellow-500' },
    AWAITING_CLIENT_INFO: { icon: Clock, color: 'text-orange-500' },
    APPROVED: { icon: CheckCircle, color: 'text-green-500' },
    AWAITING_PAYMENT: { icon: CreditCard, color: 'text-orange-500' },
    IN_PRODUCTION: { icon: Package, color: 'text-blue-500' },
    REVIEWING_DRAFTS: { icon: Package, color: 'text-purple-500' },
    FINAL_DELIVERY: { icon: CheckCircle, color: 'text-green-500' },
    COMPLETED: { icon: CheckCircle, color: 'text-green-500' },
  }

  const config = statusConfig[order.status] || { icon: Clock, color: 'text-surface-500' }
  const StatusIcon = config.icon

  return (
    <Link to={`/dashboard/orders/${order.id}`} className="card hover:shadow-md transition-shadow">
      <div className="flex items-start gap-4">
        <div className={`p-2 rounded-lg bg-surface-100 ${config.color}`}>
          <StatusIcon className="w-6 h-6" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-1">
            <h3 className="font-semibold text-surface-900">{order.order_number}</h3>
            <Badge variant={getStatusColor(order.status) as any}>
              {getStatusLabel(order.status)}
            </Badge>
          </div>
          <p className="text-sm text-surface-600 capitalize mb-2">
            {order.product_type.replace(/_/g, ' ')}
          </p>
          <p className="text-xs text-surface-500">
            Created {formatRelativeTime(order.created_at)}
          </p>
        </div>
        <ArrowRight className="w-5 h-5 text-surface-400" />
      </div>

      {/* Payment Link Banner */}
      {order.status === 'AWAITING_PAYMENT' && order.payment_link && (
        <div className="mt-4 p-3 bg-brand-50 rounded-lg border border-brand-100">
          <p className="text-sm text-brand-700 font-medium">
            Payment required to proceed. Click to view details and complete payment.
          </p>
        </div>
      )}
    </Link>
  )
}
