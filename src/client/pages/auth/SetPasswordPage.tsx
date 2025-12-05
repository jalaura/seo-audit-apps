import { useState } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { Sparkles, AlertCircle, CheckCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../lib/api'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'

export default function SetPasswordPage() {
  const navigate = useNavigate()
  const { setAuthData } = useAuth()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const email = searchParams.get('email')

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [formData, setFormData] = useState({
    password: '',
    confirmPassword: '',
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    setError('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match')
      setIsLoading(false)
      return
    }

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters')
      setIsLoading(false)
      return
    }

    try {
      const response = await api.post('/api/auth/set-password', {
        email,
        token,
        password: formData.password,
      })
      const data = await response.json()

      if (response.ok && data.token) {
        // Auto-login the user
        setAuthData(data.token, data.user)
        setSuccess(true)
        // Redirect to dashboard after a brief delay
        setTimeout(() => {
          navigate('/dashboard', { replace: true })
        }, 2000)
      } else {
        setError(data.error || 'Failed to set password')
      }
    } catch (err) {
      setError('An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  // Invalid link state
  if (!token || !email) {
    return (
      <div className="min-h-screen bg-surface-50 flex flex-col">
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md text-center">
            <div className="flex items-center justify-center mb-6">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
                <AlertCircle className="w-8 h-8 text-red-600" />
              </div>
            </div>
            <h1 className="text-2xl font-bold text-surface-900 mb-2">Invalid Setup Link</h1>
            <p className="text-surface-600 mb-6">
              This password setup link is invalid or has expired. Please contact support if you need assistance.
            </p>
            <Link to="/login">
              <Button variant="outline">Go to Login</Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // Success state
  if (success) {
    return (
      <div className="min-h-screen bg-surface-50 flex flex-col">
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md text-center">
            <div className="flex items-center justify-center mb-6">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="w-8 h-8 text-green-600" />
              </div>
            </div>
            <h1 className="text-2xl font-bold text-surface-900 mb-2">Account Ready!</h1>
            <p className="text-surface-600 mb-6">
              Your password has been set. Redirecting to your dashboard...
            </p>
            <div className="animate-pulse">
              <div className="h-2 bg-brand-200 rounded-full max-w-xs mx-auto"></div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-surface-50 flex flex-col">
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="flex items-center justify-center gap-2 mb-4">
              <Sparkles className="w-10 h-10 text-brand-600" />
            </div>
            <h1 className="text-2xl font-bold text-surface-900">Welcome to ModelsMAGIX!</h1>
            <p className="text-surface-600 mt-1">
              Set your password to access your client dashboard
            </p>
          </div>

          <div className="card">
            <div className="mb-6 p-4 bg-brand-50 rounded-lg border border-brand-100">
              <p className="text-sm text-brand-800">
                <strong>Your account:</strong> {decodeURIComponent(email || '')}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Create Password"
                name="password"
                type="password"
                placeholder="Enter a secure password"
                value={formData.password}
                onChange={handleChange}
                required
              />

              <Input
                label="Confirm Password"
                name="confirmPassword"
                type="password"
                placeholder="Confirm your password"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
              />

              <p className="text-xs text-surface-500">
                Password must be at least 8 characters long.
              </p>

              {error && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{error}</p>
              )}

              <Button type="submit" className="w-full" isLoading={isLoading}>
                Set Password & Continue
              </Button>
            </form>
          </div>

          <p className="mt-6 text-center text-sm text-surface-500">
            Already have a password?{' '}
            <Link to="/login" className="text-brand-600 hover:text-brand-700 font-medium">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
