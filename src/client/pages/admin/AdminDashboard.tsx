import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardList, Clock, CheckCircle, ArrowRight } from 'lucide-react'
import { api } from '../../lib/api'
import { Order } from '../../../shared/types'
import { formatRelativeTime, getStatusLabel, getStatusColor } from '../../lib/utils'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import Badge from '../../components/ui/Badge'

interface DashboardStats {
  total_orders: number
  pending_review: number
  in_production: number
  completed: number
  revenue: number
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [recentOrders, setRecentOrders] = useState<Order[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    fetchDashboardData()
  }, [])

  async function fetchDashboardData() {
    try {
      const [statsRes, ordersRes] = await Promise.all([
        api.get('/api/admin/stats'),
        api.get('/api/admin/orders', { params: { limit: '5', sort: 'created_at', order: 'desc' } }),
      ])

      if (statsRes.ok) {
        const statsData = await statsRes.json() as { data: DashboardStats }
        setStats(statsData.data)
      }

      if (ordersRes.ok) {
        const ordersData = await ordersRes.json() as { data?: Order[] }
        setRecentOrders(ordersData.data || [])
      }
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  const statCards = [
    { label: 'Total Orders', value: stats?.total_orders || 0, icon: ClipboardList, color: 'bg-blue-500' },
    { label: 'Pending Review', value: stats?.pending_review || 0, icon: Clock, color: 'bg-yellow-500' },
    { label: 'In Production', value: stats?.in_production || 0, icon: ClipboardList, color: 'bg-purple-500' },
    { label: 'Completed', value: stats?.completed || 0, icon: CheckCircle, color: 'bg-green-500' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-surface-900">Dashboard</h1>
        <p className="text-surface-600">Overview of your orders and activity</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat) => (
          <div key={stat.label} className="card">
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-lg ${stat.color} flex items-center justify-center`}>
                <stat.icon className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="text-2xl font-bold text-surface-900">{stat.value}</p>
                <p className="text-sm text-surface-600">{stat.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Orders */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-surface-900">Recent Orders</h2>
          <Link
            to="/admin/orders"
            className="text-sm text-brand-600 hover:text-brand-700 font-medium inline-flex items-center gap-1"
          >
            View All
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <p className="text-surface-500 text-center py-8">No orders yet</p>
        ) : (
          <div className="divide-y divide-surface-200">
            {recentOrders.map((order) => (
              <Link
                key={order.id}
                to={`/admin/orders/${order.id}`}
                className="flex items-center justify-between py-3 hover:bg-surface-50 -mx-6 px-6 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-surface-900">{order.order_number}</span>
                    <Badge variant={getStatusColor(order.status) as any}>
                      {getStatusLabel(order.status)}
                    </Badge>
                  </div>
                  <p className="text-sm text-surface-600 truncate">
                    {order.client_name} &bull; {order.product_type.replace(/_/g, ' ')}
                  </p>
                </div>
                <span className="text-sm text-surface-500">{formatRelativeTime(order.created_at)}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
