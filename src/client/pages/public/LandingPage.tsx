import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, CheckCircle, ArrowRight, Star, Zap, Shield } from 'lucide-react'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import JobRequestForm from '../../components/forms/JobRequestForm'

export default function LandingPage() {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)

  const handleSuccess = () => {
    setIsSubmitted(true)
  }

  const closeModal = () => {
    setIsModalOpen(false)
    setIsSubmitted(false)
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-40 bg-white/80 backdrop-blur-md border-b border-surface-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <Sparkles className="w-8 h-8 text-brand-600" />
              <span className="text-xl font-bold text-surface-900">ModelsMAGIX</span>
            </div>
            <div className="flex items-center gap-4">
              <Link to="/login" className="text-sm font-medium text-surface-600 hover:text-surface-900">
                Client Login
              </Link>
              <Button onClick={() => setIsModalOpen(true)} size="sm">
                Start Your Project
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-100 text-brand-700 text-sm font-medium mb-6">
            <Zap className="w-4 h-4" />
            AI-Powered Product Photography
          </div>
          <h1 className="text-5xl sm:text-6xl font-bold text-surface-900 mb-6 leading-tight">
            Transform Your Product
            <span className="text-brand-600"> Photography</span>
          </h1>
          <p className="text-xl text-surface-600 mb-8 max-w-2xl mx-auto">
            Professional lifestyle photos, model shots, and brand content created with cutting-edge AI technology.
            Elevate your brand without the traditional photoshoot hassle.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button size="lg" onClick={() => setIsModalOpen(true)}>
              Start Your Transformation
              <ArrowRight className="w-5 h-5" />
            </Button>
            <Button variant="outline" size="lg" asChild>
              <a href="#how-it-works">See How It Works</a>
            </Button>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 bg-surface-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center text-surface-900 mb-12">
            Why Choose ModelsMAGIX?
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="card text-center">
              <div className="w-12 h-12 rounded-full bg-brand-100 flex items-center justify-center mx-auto mb-4">
                <Zap className="w-6 h-6 text-brand-600" />
              </div>
              <h3 className="text-lg font-semibold text-surface-900 mb-2">Lightning Fast</h3>
              <p className="text-surface-600">
                Get professional results in days, not weeks. Our AI-powered workflow delivers quality at speed.
              </p>
            </div>
            <div className="card text-center">
              <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                <Shield className="w-6 h-6 text-green-600" />
              </div>
              <h3 className="text-lg font-semibold text-surface-900 mb-2">Quality Guaranteed</h3>
              <p className="text-surface-600">
                Every project goes through our expert review process to ensure stunning results every time.
              </p>
            </div>
            <div className="card text-center">
              <div className="w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center mx-auto mb-4">
                <Star className="w-6 h-6 text-purple-600" />
              </div>
              <h3 className="text-lg font-semibold text-surface-900 mb-2">Full Service</h3>
              <p className="text-surface-600">
                From concept to delivery, we handle everything. Just share your vision and let us create magic.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center text-surface-900 mb-4">
            How It Works
          </h2>
          <p className="text-center text-surface-600 mb-12 max-w-2xl mx-auto">
            A simple, streamlined process from request to delivery
          </p>
          <div className="grid md:grid-cols-4 gap-8">
            {[
              { step: '01', title: 'Submit Request', desc: 'Tell us about your project and upload reference images' },
              { step: '02', title: 'Review & Approve', desc: 'Our team reviews your request and provides a quote' },
              { step: '03', title: 'We Create', desc: 'Our AI experts bring your vision to life' },
              { step: '04', title: 'Download & Use', desc: 'Review drafts and download your final deliverables' },
            ].map((item, i) => (
              <div key={i} className="text-center">
                <div className="text-4xl font-bold text-brand-200 mb-4">{item.step}</div>
                <h3 className="text-lg font-semibold text-surface-900 mb-2">{item.title}</h3>
                <p className="text-surface-600 text-sm">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-brand-600">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">
            Ready to Transform Your Brand?
          </h2>
          <p className="text-brand-100 mb-8">
            Join hundreds of brands already using ModelsMAGIX for their product photography needs.
          </p>
          <Button
            variant="secondary"
            size="lg"
            onClick={() => setIsModalOpen(true)}
            className="bg-white text-brand-600 hover:bg-brand-50"
          >
            Start Your Transformation
            <ArrowRight className="w-5 h-5" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t border-surface-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-brand-600" />
              <span className="font-semibold text-surface-900">ModelsMAGIX</span>
            </div>
            <p className="text-sm text-surface-500">
              &copy; {new Date().getFullYear()} ModelsMAGIX. All rights reserved.
            </p>
          </div>
        </div>
      </footer>

      {/* Job Request Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={isSubmitted ? undefined : 'Start Your Project'}
        size="lg"
      >
        {isSubmitted ? (
          <div className="text-center py-8">
            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
            <h3 className="text-xl font-semibold text-surface-900 mb-2">
              Request Submitted!
            </h3>
            <p className="text-surface-600 mb-6">
              Your request has been submitted successfully. A specialist will review it shortly and contact you.
            </p>
            <Button onClick={closeModal}>Close</Button>
          </div>
        ) : (
          <JobRequestForm onSuccess={handleSuccess} />
        )}
      </Modal>
    </div>
  )
}
