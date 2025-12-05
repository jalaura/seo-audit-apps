import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  Calendar,
  MessageSquare,
  Upload,
  Send,
  CheckCircle,
  XCircle,
  HelpCircle,
  FileImage,
  Download,
  Clock,
  Users,
  Save
} from 'lucide-react'
import { api } from '../../lib/api'
import { OrderWithDetails, OrderStatus } from '../../../shared/types'
import { formatDateTime, getStatusLabel, getStatusColor } from '../../lib/utils'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import Textarea from '../../components/ui/Textarea'
import FileUpload from '../../components/ui/FileUpload'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'

export default function AdminOrderDetail() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const [order, setOrder] = useState<OrderWithDetails | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isActionLoading, setIsActionLoading] = useState(false)

  // Modal states
  const [showMessageModal, setShowMessageModal] = useState(false)
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [showInfoRequestModal, setShowInfoRequestModal] = useState(false)
  const [message, setMessage] = useState('')
  const [uploadFiles, setUploadFiles] = useState<File[]>([])
  const [uploadType, setUploadType] = useState<'draft' | 'final'>('draft')

  // Order settings
  const [estimatedDelivery, setEstimatedDelivery] = useState('')
  const [assignedTo, setAssignedTo] = useState('')
  const [teamMembers, setTeamMembers] = useState<{ id: string; name: string; email: string }[]>([])
  const [isSavingSettings, setIsSavingSettings] = useState(false)

  useEffect(() => {
    fetchOrder()
    fetchTeamMembers()
  }, [orderId])

  useEffect(() => {
    if (order) {
      setEstimatedDelivery(order.estimated_delivery || '')
      setAssignedTo(order.assigned_to || '')
    }
  }, [order])

  async function fetchOrder() {
    try {
      const response = await api.get(`/api/admin/orders/${orderId}`)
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

  async function fetchTeamMembers() {
    try {
      const response = await api.get('/api/admin/team')
      if (response.ok) {
        const data = await response.json()
        setTeamMembers(data.data || [])
      }
    } catch (error) {
      console.error('Failed to fetch team members:', error)
    }
  }

  async function saveOrderSettings() {
    setIsSavingSettings(true)
    try {
      const response = await api.patch(`/api/admin/orders/${orderId}`, {
        estimated_delivery: estimatedDelivery || null,
        assigned_to: assignedTo || null,
      })
      if (response.ok) {
        fetchOrder()
      }
    } catch (error) {
      console.error('Failed to save order settings:', error)
    } finally {
      setIsSavingSettings(false)
    }
  }

  async function updateStatus(newStatus: OrderStatus, notes?: string) {
    setIsActionLoading(true)
    try {
      const response = await api.patch(`/api/admin/orders/${orderId}/status`, {
        status: newStatus,
        notes,
      })
      if (response.ok) {
        fetchOrder()
      }
    } catch (error) {
      console.error('Failed to update status:', error)
    } finally {
      setIsActionLoading(false)
    }
  }

  async function sendMessage() {
    if (!message.trim()) return
    setIsActionLoading(true)
    try {
      const response = await api.post(`/api/admin/orders/${orderId}/messages`, {
        message: message.trim(),
      })
      if (response.ok) {
        setMessage('')
        setShowMessageModal(false)
        fetchOrder()
      }
    } catch (error) {
      console.error('Failed to send message:', error)
    } finally {
      setIsActionLoading(false)
    }
  }

  async function requestMoreInfo() {
    if (!message.trim()) return
    setIsActionLoading(true)
    try {
      await api.post(`/api/admin/orders/${orderId}/messages`, {
        message: message.trim(),
      })
      await updateStatus('AWAITING_CLIENT_INFO', 'Requested more information from client')
      setMessage('')
      setShowInfoRequestModal(false)
    } catch (error) {
      console.error('Failed to request info:', error)
    } finally {
      setIsActionLoading(false)
    }
  }

  async function approveAndSendPaymentLink() {
    setIsActionLoading(true)
    try {
      const response = await api.post(`/api/admin/orders/${orderId}/approve`)
      if (response.ok) {
        fetchOrder()
      }
    } catch (error) {
      console.error('Failed to approve order:', error)
    } finally {
      setIsActionLoading(false)
    }
  }

  async function uploadDeliverables() {
    if (uploadFiles.length === 0) return
    setIsActionLoading(true)
    try {
      for (const file of uploadFiles) {
        const formData = new FormData()
        formData.append('file', file)
        formData.append('order_id', orderId!)
        formData.append('file_type', uploadType)

        await fetch('/api/files/upload', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${localStorage.getItem('auth_token')}`,
          },
          body: formData,
        })
      }

      // Update status based on upload type
      if (uploadType === 'draft') {
        await updateStatus('REVIEWING_DRAFTS', 'Draft files uploaded for review')
      } else {
        await updateStatus('FINAL_DELIVERY', 'Final deliverables uploaded')
      }

      setUploadFiles([])
      setShowUploadModal(false)
      fetchOrder()
    } catch (error) {
      console.error('Failed to upload files:', error)
    } finally {
      setIsActionLoading(false)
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
        <Button variant="ghost" onClick={() => navigate('/admin/orders')} className="mt-4">
          Back to Orders
        </Button>
      </div>
    )
  }

  const referenceFiles = order.files?.filter((f) => f.file_type === 'reference') || []
  const draftFiles = order.files?.filter((f) => f.file_type === 'draft') || []
  const finalFiles = order.files?.filter((f) => f.file_type === 'final') || []

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/admin/orders')}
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
          <p className="text-surface-600">
            Created {formatDateTime(order.created_at)}
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Client Info */}
          <div className="card">
            <h2 className="text-lg font-semibold text-surface-900 mb-4">Client Information</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="flex items-center gap-3">
                <User className="w-5 h-5 text-surface-400" />
                <div>
                  <p className="text-sm text-surface-500">Name</p>
                  <p className="font-medium text-surface-900">{order.client_name}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-surface-400" />
                <div>
                  <p className="text-sm text-surface-500">Email</p>
                  <p className="font-medium text-surface-900">{order.client_email}</p>
                </div>
              </div>
              {order.client_phone && (
                <div className="flex items-center gap-3">
                  <Phone className="w-5 h-5 text-surface-400" />
                  <div>
                    <p className="text-sm text-surface-500">Phone</p>
                    <p className="font-medium text-surface-900">{order.client_phone}</p>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-3">
                <Calendar className="w-5 h-5 text-surface-400" />
                <div>
                  <p className="text-sm text-surface-500">Product Type</p>
                  <p className="font-medium text-surface-900 capitalize">
                    {order.product_type.replace(/_/g, ' ')}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Notes */}
          {order.notes && (
            <div className="card">
              <h2 className="text-lg font-semibold text-surface-900 mb-2">Client Notes</h2>
              <p className="text-surface-600 whitespace-pre-wrap">{order.notes}</p>
            </div>
          )}

          {/* Reference Files */}
          {referenceFiles.length > 0 && (
            <div className="card">
              <h2 className="text-lg font-semibold text-surface-900 mb-4">Reference Files</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {referenceFiles.map((file) => (
                  <a
                    key={file.id}
                    href={file.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-3 bg-surface-50 rounded-lg hover:bg-surface-100 transition-colors"
                  >
                    <FileImage className="w-8 h-8 text-surface-400" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-surface-900 truncate">{file.file_name}</p>
                      <p className="text-xs text-surface-500">Click to view</p>
                    </div>
                    <Download className="w-4 h-4 text-surface-400" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Messages */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-surface-900">Messages</h2>
              <Button size="sm" variant="outline" onClick={() => setShowMessageModal(true)}>
                <MessageSquare className="w-4 h-4" />
                Send Message
              </Button>
            </div>
            {order.messages?.length === 0 ? (
              <p className="text-surface-500 text-center py-4">No messages yet</p>
            ) : (
              <div className="space-y-4">
                {order.messages?.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-4 rounded-lg ${
                      msg.sender_role === 'admin' ? 'bg-brand-50 ml-4' : 'bg-surface-50 mr-4'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-medium text-surface-900">{msg.sender_name}</span>
                      <span className="text-xs text-surface-500">{formatDateTime(msg.created_at)}</span>
                    </div>
                    <p className="text-surface-700">{msg.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Deliverables */}
          {(draftFiles.length > 0 || finalFiles.length > 0) && (
            <div className="card">
              <h2 className="text-lg font-semibold text-surface-900 mb-4">Deliverables</h2>

              {draftFiles.length > 0 && (
                <div className="mb-4">
                  <h3 className="text-sm font-medium text-surface-700 mb-2">Draft Files</h3>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {draftFiles.map((file) => (
                      <a
                        key={file.id}
                        href={file.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 p-2 bg-yellow-50 rounded-lg hover:bg-yellow-100"
                      >
                        <FileImage className="w-5 h-5 text-yellow-600" />
                        <span className="text-sm text-surface-700 truncate">{file.file_name}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {finalFiles.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-surface-700 mb-2">Final Files</h3>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {finalFiles.map((file) => (
                      <a
                        key={file.id}
                        href={file.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 p-2 bg-green-50 rounded-lg hover:bg-green-100"
                      >
                        <FileImage className="w-5 h-5 text-green-600" />
                        <span className="text-sm text-surface-700 truncate">{file.file_name}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sidebar Actions */}
        <div className="space-y-6">
          {/* Order Settings */}
          <div className="card">
            <h2 className="text-lg font-semibold text-surface-900 mb-4">Order Settings</h2>
            <div className="space-y-4">
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-surface-700 mb-1.5">
                  <Clock className="w-4 h-4" />
                  Estimated Delivery
                </label>
                <Input
                  type="date"
                  value={estimatedDelivery}
                  onChange={(e) => setEstimatedDelivery(e.target.value)}
                />
              </div>
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-surface-700 mb-1.5">
                  <Users className="w-4 h-4" />
                  Assigned To
                </label>
                <Select
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  options={[
                    { value: '', label: 'Unassigned' },
                    ...teamMembers.map((m) => ({ value: m.id, label: m.name })),
                  ]}
                />
              </div>
              <Button
                size="sm"
                variant="outline"
                className="w-full"
                onClick={saveOrderSettings}
                isLoading={isSavingSettings}
              >
                <Save className="w-4 h-4" />
                Save Settings
              </Button>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="card">
            <h2 className="text-lg font-semibold text-surface-900 mb-4">Actions</h2>
            <div className="space-y-3">
              {order.status === 'PENDING_REVIEW' && (
                <>
                  <Button
                    className="w-full"
                    onClick={approveAndSendPaymentLink}
                    isLoading={isActionLoading}
                  >
                    <CheckCircle className="w-4 h-4" />
                    Approve & Send Payment Link
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => setShowInfoRequestModal(true)}
                  >
                    <HelpCircle className="w-4 h-4" />
                    Request More Info
                  </Button>
                </>
              )}

              {order.status === 'AWAITING_CLIENT_INFO' && (
                <Button
                  className="w-full"
                  onClick={approveAndSendPaymentLink}
                  isLoading={isActionLoading}
                >
                  <CheckCircle className="w-4 h-4" />
                  Approve & Send Payment Link
                </Button>
              )}

              {order.status === 'IN_PRODUCTION' && (
                <Button
                  className="w-full"
                  onClick={() => {
                    setUploadType('draft')
                    setShowUploadModal(true)
                  }}
                >
                  <Upload className="w-4 h-4" />
                  Upload Draft Files
                </Button>
              )}

              {order.status === 'REVIEWING_DRAFTS' && (
                <Button
                  className="w-full"
                  onClick={() => {
                    setUploadType('final')
                    setShowUploadModal(true)
                  }}
                >
                  <Upload className="w-4 h-4" />
                  Upload Final Files
                </Button>
              )}

              {order.status === 'FINAL_DELIVERY' && (
                <Button
                  className="w-full"
                  onClick={() => updateStatus('COMPLETED', 'Order completed')}
                  isLoading={isActionLoading}
                >
                  <CheckCircle className="w-4 h-4" />
                  Mark as Completed
                </Button>
              )}

              {order.status !== 'COMPLETED' && order.status !== 'CANCELLED' && (
                <Button
                  variant="ghost"
                  className="w-full text-red-600 hover:text-red-700 hover:bg-red-50"
                  onClick={() => updateStatus('CANCELLED', 'Order cancelled by admin')}
                  isLoading={isActionLoading}
                >
                  <XCircle className="w-4 h-4" />
                  Cancel Order
                </Button>
              )}
            </div>
          </div>

          {/* Status History */}
          <div className="card">
            <h2 className="text-lg font-semibold text-surface-900 mb-4">Status History</h2>
            <div className="space-y-3">
              {order.status_history?.map((history, index) => (
                <div key={history.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className="w-2 h-2 rounded-full bg-brand-600" />
                    {index < order.status_history.length - 1 && (
                      <div className="w-0.5 flex-1 bg-surface-200" />
                    )}
                  </div>
                  <div className="pb-3">
                    <p className="text-sm font-medium text-surface-900">
                      {getStatusLabel(history.status)}
                    </p>
                    <p className="text-xs text-surface-500">{formatDateTime(history.created_at)}</p>
                    {history.notes && (
                      <p className="text-xs text-surface-600 mt-1">{history.notes}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Send Message Modal */}
      <Modal
        isOpen={showMessageModal}
        onClose={() => setShowMessageModal(false)}
        title="Send Message to Client"
      >
        <div className="space-y-4">
          <Textarea
            placeholder="Type your message..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
          />
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setShowMessageModal(false)}>
              Cancel
            </Button>
            <Button onClick={sendMessage} isLoading={isActionLoading}>
              <Send className="w-4 h-4" />
              Send Message
            </Button>
          </div>
        </div>
      </Modal>

      {/* Request Info Modal */}
      <Modal
        isOpen={showInfoRequestModal}
        onClose={() => setShowInfoRequestModal(false)}
        title="Request More Information"
      >
        <div className="space-y-4">
          <p className="text-sm text-surface-600">
            Ask the client for additional information or clarification. This will change the order status to "Awaiting Info".
          </p>
          <Textarea
            placeholder="What information do you need from the client?"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
          />
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setShowInfoRequestModal(false)}>
              Cancel
            </Button>
            <Button onClick={requestMoreInfo} isLoading={isActionLoading}>
              <HelpCircle className="w-4 h-4" />
              Request Info
            </Button>
          </div>
        </div>
      </Modal>

      {/* Upload Files Modal */}
      <Modal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        title={uploadType === 'draft' ? 'Upload Draft Files' : 'Upload Final Deliverables'}
        size="lg"
      >
        <div className="space-y-4">
          <FileUpload
            accept="image/*,.pdf,.zip"
            multiple
            maxFiles={10}
            maxSize={50}
            onChange={setUploadFiles}
            helperText={
              uploadType === 'draft'
                ? 'Upload draft files for client review'
                : 'Upload final deliverables for the client'
            }
          />
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setShowUploadModal(false)}>
              Cancel
            </Button>
            <Button
              onClick={uploadDeliverables}
              isLoading={isActionLoading}
              disabled={uploadFiles.length === 0}
            >
              <Upload className="w-4 h-4" />
              Upload Files
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
