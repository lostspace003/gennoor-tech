'use client'

import { useState } from 'react'
import { Award, Clock, DollarSign, Target, BookOpen, CheckCircle, Info, Send, Filter, X, Users, Globe } from 'lucide-react'
import Link from 'next/link'
import { ExamPrepIllustration } from '@/components/illustrations/Illustrations'
import Ground from '@/components/stage/Ground'
import { Ico } from '@/components/stage/Ico'
import { microsoftCertifications, googleCertifications, awsCertifications, githubCertifications, aiCertsCertifications } from '@/data/certification-prep'
import CertificationDetailsModal from '@/components/certifications/CertificationDetailsModal'
import CertificationEnquiryForm from '@/components/certifications/CertificationEnquiryForm'

/** Why prepare with us: the same six points as before, as calm tiles. */
const WHY = [
  { icon: Award, tone: 'blue', title: 'Expert Trainer', body: 'Learn from a Microsoft Certified Trainer who holds the certifications you are preparing for.' },
  { icon: Target, tone: 'violet', title: 'Exam Guidance', body: 'Help choosing the certification that fits your role and your timeline.' },
  { icon: BookOpen, tone: 'green', title: 'Official Content', body: 'Updated curriculum aligned with the latest exam objectives.' },
  { icon: CheckCircle, tone: 'gold', title: 'Practice Tests', body: 'Mock exams and hands-on labs for a real exam experience.' },
  { icon: Users, tone: 'rose', title: 'Small Batches', body: 'Personal attention, with at most 10 participants in a batch.' },
  { icon: Globe, tone: 'cyan', title: 'Flexible Delivery', body: 'On-site, online or a mix of both, wherever you are.' },
] as const

export default function CertificationPreparationPage() {
  const [selectedProvider, setSelectedProvider] = useState<'all' | 'Microsoft' | 'Google' | 'AWS' | 'GitHub' | 'AI CERTs'>('all')
  const [selectedLevel, setSelectedLevel] = useState<'all' | 'Fundamentals' | 'Associate' | 'Expert' | 'Specialty'>('all')
  const [selectedCertification, setSelectedCertification] = useState<any>(null)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [showEnquiryForm, setShowEnquiryForm] = useState(false)

  // Combine all certifications
  const allCerts = [
    ...microsoftCertifications,
    ...googleCertifications,
    ...awsCertifications,
    ...githubCertifications,
    ...aiCertsCertifications
  ]

  // Filter certifications
  const filteredCertifications = allCerts.filter(cert => {
    const matchesProvider = selectedProvider === 'all' || cert.provider === selectedProvider
    const matchesLevel = selectedLevel === 'all' || cert.level === selectedLevel
    return matchesProvider && matchesLevel
  })

  // Group certifications by provider
  const groupedCertifications = {
    Microsoft: filteredCertifications.filter(c => c.provider === 'Microsoft'),
    Google: filteredCertifications.filter(c => c.provider === 'Google'),
    AWS: filteredCertifications.filter(c => c.provider === 'AWS'),
    GitHub: filteredCertifications.filter(c => c.provider === 'GitHub'),
    'AI CERTs': filteredCertifications.filter(c => c.provider === 'AI CERTs')
  }

  const handleViewDetails = (cert: any) => {
    setSelectedCertification(cert)
    setShowDetailsModal(true)
  }

  const handleEnquiry = (cert: any) => {
    setSelectedCertification(cert)
    setShowEnquiryForm(true)
  }

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'Fundamentals':
        return 'bg-green-100 text-green-800 border-green-200'
      case 'Associate':
        return 'bg-primary-100 text-primary-800 border-primary-200'
      case 'Expert':
        return 'bg-gray-100 text-gray-800 border-gray-200'
      case 'Specialty':
        return 'bg-amber-100 text-amber-800 border-amber-200'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getProviderColor = (provider: string) => {
    switch (provider) {
      case 'Microsoft':
        return 'bg-primary-600'
      case 'Google':
        return 'bg-red-600'
      case 'AWS':
        return 'bg-amber-600'
      case 'GitHub':
        return 'bg-gray-800'
      case 'AI CERTs':
        return 'bg-amber-600'
      default:
        return 'bg-gray-600'
    }
  }

  return (
    <div className="min-h-screen">
      {/* ===== Top ===== */}
      <Ground glow="blue" mx={72} my={36} className="px-4 sm:px-6 pt-8 lg:pt-12 pb-8 lg:pb-10">
        <div className="max-w-[1120px] mx-auto flex flex-col-reverse lg:flex-row lg:items-center lg:justify-between gap-6 lg:gap-10">
          <div className="max-w-[680px]">
            <h1 className="st-rise display-hero">Exam Prep</h1>
            <p className="st-rise lede mt-5" style={{ '--i': 1 } as React.CSSProperties}>
              Prepare for Microsoft, AWS, Google Cloud, GitHub and AI CERTs exams with a Microsoft Certified Trainer.
            </p>
            <div className="st-rise flex flex-col sm:flex-row gap-4 sm:gap-6 sm:items-center mt-7" style={{ '--i': 2 } as React.CSSProperties}>
              <a href="#enquiry" className="st-pill self-start">Ask which exam fits you</a>
              <a href="#exams" className="st-link text-[16px]">See the {filteredCertifications.length} exams ›</a>
            </div>
          </div>
          <ExamPrepIllustration className="w-[80px] h-[80px] lg:w-[112px] lg:h-[112px] shrink-0" />
        </div>
      </Ground>

      {/* ===== Filters: one quiet row above the exams ===== */}
      <section id="exams" className="px-4 sm:px-6 pt-8 lg:pt-10 scroll-mt-20" aria-label="Filter the exams">
        <div className="max-w-[1120px] mx-auto flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-gray-600">
            <Filter className="w-4 h-4" aria-hidden />
            Filter
          </span>
          <select
            value={selectedProvider}
            onChange={(e) => setSelectedProvider(e.target.value as any)}
            aria-label="Provider"
            className="h-10 px-3.5 text-[14px] border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500 bg-raised text-gray-900"
          >
            <option value="all">All Providers</option>
            <option value="Microsoft">Microsoft</option>
            <option value="Google">Google Cloud</option>
            <option value="AWS">AWS</option>
            <option value="GitHub">GitHub</option>
            <option value="AI CERTs">AI CERTs</option>
          </select>
          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value as any)}
            aria-label="Level"
            className="h-10 px-3.5 text-[14px] border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500 bg-raised text-gray-900"
          >
            <option value="all">All Levels</option>
            <option value="Fundamentals">Fundamentals</option>
            <option value="Associate">Associate</option>
            <option value="Expert">Expert</option>
            <option value="Specialty">Specialty</option>
          </select>
          {(selectedProvider !== 'all' || selectedLevel !== 'all') && (
            <button
              onClick={() => {
                setSelectedProvider('all')
                setSelectedLevel('all')
              }}
              className="inline-flex items-center h-10 px-3 text-[14px] text-gray-700 hover:text-primary-700 rounded-xl transition-colors"
            >
              <X className="w-4 h-4 mr-1" aria-hidden />
              Clear filters
            </button>
          )}
          <p className="text-[14px] text-gray-500 sm:ml-auto w-full sm:w-auto" aria-live="polite">
            Showing <span className="font-semibold text-gray-900">{filteredCertifications.length}</span> certification{filteredCertifications.length !== 1 ? 's' : ''}
          </p>
        </div>
      </section>

      {/* Certifications Grid */}
      <section className="px-4 sm:px-6 py-8 lg:py-10">
        <div className="max-w-[1120px] mx-auto">
          {Object.entries(groupedCertifications).map(([provider, certs]) => {
            if (certs.length === 0) return null

            return (
              <div key={provider} className="mb-10 last:mb-0">
                <div className="flex items-center mb-5">
                  <div className={`w-1.5 h-7 ${getProviderColor(provider)} mr-3.5 rounded`}></div>
                  <h2 className="font-heading text-[22px] sm:text-[24px] font-bold tracking-[-0.02em] text-gray-900">{provider} Certifications</h2>
                  <span className="ml-3 px-2 py-1 bg-gray-100 text-gray-600 text-sm rounded-full">
                    {certs.length} available
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                  {certs.map((cert) => (
                    <div
                      key={cert.id}
                      className="st-card st-lit overflow-hidden group flex flex-col"
                    >
                      {/* Card Header */}
                      <div className={`h-2 ${getProviderColor(cert.provider)}`}></div>

                      <div className="p-5 sm:p-6 flex flex-col flex-1">
                        {/* Certification Code and Level */}
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <span className="text-2xl font-bold text-primary-600">{cert.code}</span>
                            <h3 className="text-lg font-semibold text-gray-900 mt-1">
                              {cert.title}
                            </h3>
                          </div>
                          <span className={`px-2 py-1 text-xs font-medium rounded-full border ${getLevelColor(cert.level)}`}>
                            {cert.level}
                          </span>
                        </div>

                        <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                          {cert.description}
                        </p>

                        {/* Meta Information */}
                        <div className="space-y-2 mb-4">
                          <div className="flex items-center text-sm text-gray-500">
                            <Clock className="w-4 h-4 mr-2" />
                            Duration: {cert.examDuration}
                          </div>
                          <div className="flex items-center text-sm text-gray-500">
                            <Target className="w-4 h-4 mr-2" />
                            Pass Score: {cert.passingScore}
                          </div>
                        </div>

                        {/* Topics Preview */}
                        <div className="mb-4">
                          <p className="text-xs font-medium text-gray-700 mb-2">Key Topics:</p>
                          <ul className="space-y-1">
                            {cert.topics.slice(0, 2).map((topic: string, idx: number) => (
                              <li key={idx} className="flex items-start gap-2 text-[13px] leading-[1.45] text-gray-600">
                                <CheckCircle className="w-3.5 h-3.5 mt-[3px] shrink-0 text-primary-600" aria-hidden />
                                <span className="line-clamp-1">{topic}</span>
                              </li>
                            ))}
                            {cert.topics.length > 2 && (
                              <li className="pl-[22px] text-[13px] text-gray-500">and {cert.topics.length - 2} more</li>
                            )}
                          </ul>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-2 mt-auto">
                          <button
                            onClick={() => handleViewDetails(cert)}
                            className="flex-1 inline-flex items-center justify-center h-10 px-4 bg-raised ring-1 ring-gray-200 text-gray-700 text-sm font-semibold rounded-full hover:ring-primary-300 hover:text-primary-700 transition-all"
                          >
                            <Info className="w-4 h-4 mr-2" />
                            More Details
                          </button>
                          <button
                            onClick={() => handleEnquiry(cert)}
                            className="flex-1 inline-flex items-center justify-center h-10 px-4 bg-primary-600 hover:bg-primary-500 text-white text-sm font-semibold rounded-full transition-colors"
                          >
                            <Send className="w-4 h-4 mr-2" />
                            Enquire
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* ===== Why prepare with us ===== */}
      <section className="px-4 sm:px-6 py-10 lg:py-14 bg-gray-50" aria-labelledby="why-prep">
        <div className="max-w-[1120px] mx-auto">
          <h2 id="why-prep" className="display-section">Why prepare with us.</h2>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 mt-7">
            {WHY.map(w => (
              <li key={w.title} className="st-card p-5 sm:p-6">
                <Ico icon={w.icon} tone={w.tone} size={42} />
                <h3 className="text-[17px] font-semibold text-gray-900 mt-4">{w.title}</h3>
                <p className="text-[14.5px] leading-[1.55] text-gray-600 mt-1.5">{w.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ===== Enquiry: the close of the page ===== */}
      <section id="enquiry" className="px-4 sm:px-6 py-10 lg:py-14 scroll-mt-20" aria-labelledby="enquiry-title">
        <div className="max-w-[860px] mx-auto">
          <div className="st-card p-5 sm:p-8">
            <h2 id="enquiry-title" className="display-section">Not sure which exam?</h2>
            <p className="text-[15.5px] leading-[1.6] text-gray-600 mt-2 mb-7">
              Tell us your role and your goal, and our trainer will suggest the certification that fits and how to prepare for it.
            </p>
            <CertificationEnquiryForm
              selectedCertification={null}
              embedded={true}
            />
          </div>
        </div>
      </section>

      {/* Modals */}
      {selectedCertification && (
        <>
          <CertificationDetailsModal
            isOpen={showDetailsModal}
            onClose={() => setShowDetailsModal(false)}
            certification={selectedCertification}
            onEnquire={() => {
              setShowDetailsModal(false)
              setShowEnquiryForm(true)
            }}
          />

          {!showDetailsModal && (
            <CertificationEnquiryForm
              isOpen={showEnquiryForm}
              onClose={() => setShowEnquiryForm(false)}
              selectedCertification={selectedCertification}
            />
          )}
        </>
      )}
    </div>
  )
}
