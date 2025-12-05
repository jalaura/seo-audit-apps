import { useState } from 'react'
import { api } from '../../lib/api'
import Button from '../ui/Button'
import Input from '../ui/Input'
import Select from '../ui/Select'
import Textarea from '../ui/Textarea'
import FileUpload from '../ui/FileUpload'

interface JobRequestFormProps {
  onSuccess: () => void
}

const productTypeOptions = [
  { value: 'lifestyle_photography', label: 'Lifestyle Photography' },
  { value: 'product_photography', label: 'Product Photography' },
  { value: 'model_photography', label: 'Model Photography' },
  { value: 'brand_content', label: 'Brand Content' },
  { value: 'social_media_content', label: 'Social Media Content' },
  { value: 'other', label: 'Other' },
]

export default function JobRequestForm({ onSuccess }: JobRequestFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    product_type: '',
    notes: '',
  })
  const [files, setFiles] = useState<File[]>([])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }))
    }
  }

  const validate = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.name.trim()) {
      newErrors.name = 'Full name is required'
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email'
    }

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
      // Generate a temporary order ID for file uploads
      const tempOrderId = crypto.randomUUID()
      const uploadedFileKeys: string[] = []

      // Upload files first using public endpoint
      if (files.length > 0) {
        for (const file of files) {
          const formDataObj = new FormData()
          formDataObj.append('file', file)
          formDataObj.append('temp_order_id', tempOrderId)

          const uploadResponse = await fetch('/api/files/upload-public', {
            method: 'POST',
            body: formDataObj,
          })

          if (uploadResponse.ok) {
            const uploadData = await uploadResponse.json()
            if (uploadData.data?.r2_key) {
              uploadedFileKeys.push(uploadData.data.r2_key)
            }
          }
        }
      }

      // Create the order
      const response = await api.post('/api/orders', {
        client_name: formData.name,
        client_email: formData.email,
        client_phone: formData.phone || undefined,
        product_type: formData.product_type,
        notes: formData.notes || undefined,
      })

      if (!response.ok) {
        const errorData = await response.json() as { message?: string }
        throw new Error(errorData.message || 'Failed to submit request')
      }

      const orderData = await response.json() as { data?: { id: string } }

      // Link uploaded files to the order
      if (uploadedFileKeys.length > 0 && orderData.data?.id) {
        await api.post('/api/files/link-temp-files', {
          order_id: orderData.data.id,
          temp_order_id: tempOrderId,
          file_keys: uploadedFileKeys,
        })
      }

      onSuccess()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Something went wrong'
      setErrors({ submit: message })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        label="Full Name"
        name="name"
        placeholder="John Doe"
        value={formData.name}
        onChange={handleChange}
        error={errors.name}
        required
      />

      <Input
        label="Work Email"
        name="email"
        type="email"
        placeholder="john@company.com"
        value={formData.email}
        onChange={handleChange}
        error={errors.email}
        required
      />

      <Input
        label="Phone Number"
        name="phone"
        type="tel"
        placeholder="+1 (555) 123-4567"
        value={formData.phone}
        onChange={handleChange}
        error={errors.phone}
      />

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
        label="Notes / Vision"
        name="notes"
        placeholder="Tell us about your project, goals, and any specific requirements..."
        value={formData.notes}
        onChange={handleChange}
        error={errors.notes}
        rows={4}
      />

      <FileUpload
        label="Reference Photos (Optional)"
        accept="image/*"
        multiple
        maxFiles={5}
        maxSize={10}
        onChange={setFiles}
        helperText="Upload up to 5 reference images to help us understand your vision"
      />

      {errors.submit && (
        <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{errors.submit}</p>
      )}

      <Button type="submit" className="w-full" isLoading={isSubmitting}>
        Submit Request
      </Button>
    </form>
  )
}
