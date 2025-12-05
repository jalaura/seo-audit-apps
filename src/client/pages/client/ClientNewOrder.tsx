import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle } from 'lucide-react'
import { api } from '../../lib/api'
import Button from '../../components/ui/Button'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import FileUpload from '../../components/ui/FileUpload'

const productTypeOptions = [
  { value: 'lifestyle_photography', label: 'Lifestyle Photography' },
  { value: 'product_photography', label: 'Product Photography' },
  { value: 'model_photography', label: 'Model Photography' },
  { value: 'brand_content', label: 'Brand Content' },
  { value: 'social_media_content', label: 'Social Media Content' },
  { value: 'other', label: 'Other' },
]

export default function ClientNewOrder() {
  const navigate = useNavigate()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formData, setFormData] = useState({
    product_type: '',
    notes: '',
  })
  const [files, setFiles] = useState<File[]>([])

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }))
    }
  }

  const validate = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.product_type) {
      newErrors.product_type = 'Please select a product type'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validate()) return

    setIsSubmitting(true)

    try {
      const response = await api.post('/api/client/orders', {
        product_type: formData.product_type,
        notes: formData.notes || undefined,
      })

      if (!response.ok) {
        const errorData = await response.json() as { message?: string }
        throw new Error(errorData.message || 'Failed to create order')
      }

      const orderData = await response.json() as { data?: { id: string } }

      // Upload files if any
      if (files.length > 0 && orderData.data?.id) {
        for (const file of files) {
          const formDataObj = new FormData()
          formDataObj.append('file', file)
          formDataObj.append('order_id', orderData.data.id)
          formDataObj.append('file_type', 'reference')

          await fetch('/api/files/upload', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${localStorage.getItem('auth_token')}`,
            },
            body: formDataObj,
          })
        }
      }

      setIsSuccess(true)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Something went wrong'
      setErrors({ submit: message })
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isSuccess) {
    return (
      <div className="max-w-lg mx-auto text-center py-12">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6">
          <CheckCircle className="w-8 h-8 text-green-600" />
        </div>
        <h1 className="text-2xl font-bold text-surface-900 mb-2">Order Submitted!</h1>
        <p className="text-surface-600 mb-6">
          Your order has been submitted successfully. Our team will review it and get back to you shortly.
        </p>
        <Button onClick={() => navigate('/dashboard')}>
          View My Orders
        </Button>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center gap-4 mb-6">
        <button
          onClick={() => navigate('/dashboard')}
          className="p-2 rounded-lg text-surface-600 hover:bg-surface-100"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-surface-900">New Order</h1>
          <p className="text-surface-600">Start a new project with us</p>
        </div>
      </div>

      <div className="card">
        <form onSubmit={handleSubmit} className="space-y-6">
          <Select
            label="Product Type"
            name="product_type"
            placeholder="Select a product type"
            options={productTypeOptions}
            value={formData.product_type}
            onChange={handleChange}
            error={errors.product_type}
            required
          />

          <Textarea
            label="Project Notes"
            name="notes"
            placeholder="Describe your project, vision, and any specific requirements..."
            value={formData.notes}
            onChange={handleChange}
            error={errors.notes}
            rows={5}
            helperText="Include details about your brand, target audience, and desired outcome"
          />

          <FileUpload
            label="Reference Photos"
            accept="image/*"
            multiple
            maxFiles={10}
            maxSize={10}
            onChange={setFiles}
            helperText="Upload reference images to help us understand your vision (optional)"
          />

          {errors.submit && (
            <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{errors.submit}</p>
          )}

          <div className="flex gap-4 pt-4">
            <Button type="button" variant="ghost" onClick={() => navigate('/dashboard')}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" isLoading={isSubmitting}>
              Submit Order
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
