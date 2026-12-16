import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronUp, Download, ImagePlus, Plus, Wrench, X } from 'lucide-react'
import {
  createComplaint,
  downloadComplaintImage,
  getComplaint,
  listOwnComplaints,
  submitComplaintFeedback,
} from '../auth/api.js'
import { getApiErrorMessage } from '../auth/errors.js'
import { PageContainer, PageHeader, SectionHeader } from '../../components/layout/ResidentLayoutPrimitives.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import { PriorityBadge } from '../../components/domain/community.jsx'
import { FormSheet } from '../../components/common/dialogs.jsx'
import { AlertBanner, CardSkeleton, InlineLoader, LoadingButton } from '../../components/common/feedback.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import { Button, FormField, Select, Tag, Textarea, Timeline } from '../../components/ui/primitives.jsx'
import { toast } from '../../components/ui/toast.js'
import './resident-complaints.css'

const CATEGORIES = [
  ['ELECTRICAL', 'Electrical'],
  ['PLUMBING', 'Plumbing'],
  ['CLEANING', 'Cleaning'],
  ['FURNITURE', 'Furniture'],
  ['INTERNET', 'Internet'],
  ['WATER_SUPPLY', 'Water supply'],
  ['OTHER', 'Other'],
]

const STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_FILES = 5
const MAX_BYTES = 5 * 1024 * 1024

function formatLabel(value) {
  return String(value || '')
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function ResidentMaintenancePage() {
  const queryClient = useQueryClient()
  const fileInputRef = useRef(null)

  const [statusFilter, setStatusFilter] = useState('')
  const [expandedId, setExpandedId] = useState('')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [category, setCategory] = useState('PLUMBING')
  const [description, setDescription] = useState('')
  const [images, setImages] = useState([])
  const [uploadWarnings, setUploadWarnings] = useState([])
  const [feedbackDrafts, setFeedbackDrafts] = useState({})
  const [actionError, setActionError] = useState('')

  const previewUrls = useMemo(() => images.map((file) => URL.createObjectURL(file)), [images])
  useEffect(() => () => previewUrls.forEach((url) => URL.revokeObjectURL(url)), [previewUrls])

  const complaintQuery = useQuery({
    queryKey: ['complaints', 'own', statusFilter],
    queryFn: () => listOwnComplaints({ status: statusFilter || undefined, limit: 100 }),
  })

  const detailQuery = useQuery({
    queryKey: ['complaints', 'detail', expandedId],
    queryFn: () => getComplaint(expandedId),
    enabled: Boolean(expandedId),
  })

  const createMutation = useMutation({
    mutationFn: createComplaint,
    onSuccess: async () => {
      setCategory('PLUMBING')
      setDescription('')
      setImages([])
      setUploadWarnings([])
      setActionError('')
      setSheetOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['complaints'] })
      toast.success('Maintenance request submitted')
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  })

  const feedbackMutation = useMutation({
    mutationFn: ({ complaintId, comment }) => submitComplaintFeedback(complaintId, { comment }),
    onSuccess: async (_data, { complaintId }) => {
      setFeedbackDrafts((curr) => {
        const next = { ...curr }
        delete next[complaintId]
        return next
      })
      setActionError('')
      await queryClient.invalidateQueries({ queryKey: ['complaints'] })
      toast.success('Resolution feedback submitted')
    },
    onError: (error) => setActionError(getApiErrorMessage(error)),
  })

  const handleFilesSelected = (fileList) => {
    const incoming = Array.from(fileList || [])
    const warnings = []
    const accepted = []
    for (const file of incoming) {
      if (!ALLOWED_TYPES.has(file.type)) {
        warnings.push(`${file.name}: only JPEG, PNG, or WebP images are allowed.`)
      } else if (file.size > MAX_BYTES) {
        warnings.push(`${file.name}: exceeds the 5 MB limit.`)
      } else {
        accepted.push(file)
      }
    }
    const combined = [...images, ...accepted]
    if (combined.length > MAX_FILES) {
      warnings.push(`Maximum ${MAX_FILES} images per request; extra files were ignored.`)
    }
    setUploadWarnings(warnings)
    setImages(combined.slice(0, MAX_FILES))
  }

  const downloadImage = async (complaintId, image) => {
    setActionError('')
    try {
      const file = await downloadComplaintImage(complaintId, image.id)
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = image.originalName
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setActionError(getApiErrorMessage(error))
    }
  }

  const complaints = complaintQuery.data?.data?.complaints ?? []
  const selectedComplaint = detailQuery.data

  return (
    <PageContainer>
      <PageHeader
        title="Maintenance"
        description="Report room or property maintenance issues and track resolution progress."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              createMutation.reset()
              setUploadWarnings([])
              setSheetOpen(true)
            }}
          >
            <Plus size={16} aria-hidden="true" />
            <span>Report an issue</span>
          </Button>
        }
      />

      {actionError && (
        <AlertBanner tone="danger" title="Action failed">
          {actionError}
        </AlertBanner>
      )}

      <section aria-labelledby="maintenance-history-heading">
        <SectionHeader
          id="maintenance-history-heading"
          title="Request history"
          description={complaints.length > 0 ? `${complaints.length} request${complaints.length === 1 ? '' : 's'} shown` : undefined}
          actions={
            <div className="resident-maintenance-filter">
              <Select
                aria-label="Filter requests by status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="">All statuses</option>
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {formatLabel(status)}
                  </option>
                ))}
              </Select>
            </div>
          }
        />

        {complaintQuery.isLoading && (
          <div className="resident-maintenance-list">
            <CardSkeleton lines={4} label="Loading maintenance requests…" />
            <CardSkeleton lines={4} />
          </div>
        )}

        {complaintQuery.error && (
          <EmptyState
            variant="error"
            title="Could not load maintenance requests"
            description={getApiErrorMessage(complaintQuery.error)}
            action={<Button variant="outline" size="sm" onClick={() => complaintQuery.refetch()}>Retry</Button>}
          />
        )}

        {!complaintQuery.isLoading && !complaintQuery.error && complaints.length === 0 && (
          <EmptyState
            icon={Wrench}
            variant={statusFilter ? 'filtered' : 'empty'}
            title={statusFilter ? 'No matching requests' : 'No maintenance requests yet'}
            description={
              statusFilter
                ? 'Try selecting another status filter to view your other requests.'
                : 'If something in your room or common area needs repair, report it here.'
            }
            action={
              statusFilter ? (
                <Button variant="outline" size="sm" onClick={() => setStatusFilter('')}>
                  Clear filter
                </Button>
              ) : (
                <Button variant="primary" size="sm" onClick={() => setSheetOpen(true)}>
                  Report an issue
                </Button>
              )
            }
          />
        )}

        {!complaintQuery.isLoading && !complaintQuery.error && complaints.length > 0 && (
          <ul className="resident-maintenance-list">
            {complaints.map((complaint) => {
              const isExpanded = expandedId === complaint.id
              const detail =
                isExpanded && selectedComplaint?.id === complaint.id ? selectedComplaint : complaint

              return (
                <li key={complaint.id} className="mm-card resident-maintenance-card">
                  <div className="resident-maintenance-card-head">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <Tag tone="info">{formatLabel(complaint.category)}</Tag>
                        <span className="mm-hint mm-num">{complaint.complaintId}</span>
                      </div>
                      <p className="resident-maintenance-desc">{complaint.description}</p>
                    </div>
                    <div className="resident-maintenance-badges">
                      <StatusBadge status={complaint.status} />
                      <PriorityBadge level={complaint.priority} />
                    </div>
                  </div>

                  <div className="resident-maintenance-meta">
                    <span>
                      Submitted{' '}
                      {new Intl.DateTimeFormat('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      }).format(new Date(complaint.createdAt))}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setExpandedId(isExpanded ? '' : complaint.id)
                        setActionError('')
                      }}
                    >
                      <span>{isExpanded ? 'Hide details' : 'Details & history'}</span>
                      {isExpanded ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
                    </Button>
                  </div>

                  {isExpanded && (
                    <div className="resident-maintenance-details">
                      {detailQuery.isLoading && <InlineLoader dots label="Loading status history…" />}
                      {detailQuery.error && (
                        <AlertBanner tone="danger">{getApiErrorMessage(detailQuery.error)}</AlertBanner>
                      )}

                      {detail.images?.length > 0 && (
                        <div>
                          <h3 className="resident-maintenance-subhead">Attachments</h3>
                          <ul className="resident-maintenance-files">
                            {detail.images.map((img) => (
                              <li key={img.id}>
                                <span className="truncate">{img.originalName}</span>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => downloadImage(complaint.id, img)}
                                >
                                  <Download size={14} aria-hidden="true" />
                                  <span>Download</span>
                                </Button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {detail.statusHistory?.length > 0 && (
                        <div>
                          <h3 className="resident-maintenance-subhead">Status timeline</h3>
                          <Timeline
                            items={detail.statusHistory.map((entry, idx, arr) => ({
                              title:
                                entry.fromStatus && entry.fromStatus !== entry.toStatus
                                  ? `${formatLabel(entry.toStatus)} (from ${formatLabel(entry.fromStatus)})`
                                  : formatLabel(entry.toStatus),
                              meta: [
                                new Date(entry.changedAt).toLocaleString('en-IN'),
                                `Priority: ${formatLabel(entry.priority)}`,
                                entry.assignedStaff ? `Assigned to ${entry.assignedStaff}` : '',
                                entry.resolutionNotes || '',
                              ]
                                .filter(Boolean)
                                .join(' · '),
                              state: idx === arr.length - 1 ? 'now' : 'done',
                            }))}
                          />
                        </div>
                      )}

                      {detail.feedback && (
                        <div className="resident-maintenance-feedback-box">
                          <h3 className="resident-maintenance-subhead">Your resolution feedback</h3>
                          <p className="m-0 text-sm">{detail.feedback.comment}</p>
                        </div>
                      )}

                      {['RESOLVED', 'CLOSED'].includes(detail.status) && !detail.feedback && (
                        <form
                          className="resident-maintenance-feedback-form"
                          onSubmit={(event) => {
                            event.preventDefault()
                            feedbackMutation.mutate({
                              complaintId: complaint.id,
                              comment: feedbackDrafts[complaint.id] || '',
                            })
                          }}
                        >
                          <FormField
                            label="How was the resolution?"
                            htmlFor={`fb-${complaint.id}`}
                            required
                            hint="Share brief feedback once the issue has been resolved."
                          >
                            <Textarea
                              id={`fb-${complaint.id}`}
                              required
                              minLength={5}
                              maxLength={1000}
                              rows={3}
                              value={feedbackDrafts[complaint.id] || ''}
                              onChange={(event) =>
                                setFeedbackDrafts((curr) => ({
                                  ...curr,
                                  [complaint.id]: event.target.value,
                                }))
                              }
                            />
                          </FormField>
                          <div>
                            <LoadingButton
                              className="mm-btn mm-btn-primary mm-btn-sm"
                              type="submit"
                              loading={feedbackMutation.isPending}
                              loadingText="Submitting…"
                              disabled={
                                feedbackMutation.isPending ||
                                (feedbackDrafts[complaint.id] || '').trim().length < 5
                              }
                            >
                              Submit feedback
                            </LoadingButton>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <FormSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Report a maintenance issue"
        submitLabel="Submit request"
        loading={createMutation.isPending}
        onSubmit={() => {
          if (description.trim().length >= 5) {
            createMutation.mutate({ category, description, images })
          }
        }}
      >
        {createMutation.error && (
          <AlertBanner tone="danger" title="Could not submit request">
            {getApiErrorMessage(createMutation.error)}
          </AlertBanner>
        )}

        <FormField label="Category" htmlFor="complaint-category" required>
          <Select
            id="complaint-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {CATEGORIES.map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField
          label="Description"
          htmlFor="complaint-description"
          required
          hint="Minimum 5 characters. Include room number or exact location."
        >
          <Textarea
            id="complaint-description"
            required
            minLength={5}
            maxLength={2000}
            rows={4}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Describe where the issue is and what needs attention…"
          />
        </FormField>

        <FormField
          label="Attachments (optional)"
          hint={`JPEG, PNG, or WebP · up to ${MAX_FILES} images, 5 MB each (${images.length}/${MAX_FILES} selected)`}
        >
          <div className="resident-upload-box">
            {images.length > 0 && (
              <div className="mm-thumbs">
                {images.map((file, index) => (
                  <div key={`${file.name}-${index}`} className="mm-thumb">
                    <img src={previewUrls[index]} alt={file.name} />
                    <button
                      type="button"
                      aria-label={`Remove ${file.name}`}
                      onClick={() => setImages((curr) => curr.filter((_, i) => i !== index))}
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {images.length < MAX_FILES && (
              <button
                type="button"
                className="mm-drop w-full"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus size={18} className="mx-auto mb-1" aria-hidden="true" />
                <b>Choose images</b> or attach photos
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              hidden
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(event) => {
                handleFilesSelected(event.target.files)
                event.target.value = ''
              }}
            />

            {uploadWarnings.length > 0 && (
              <p className="mm-error m-0" role="alert">
                {uploadWarnings.join(' ')}
              </p>
            )}
          </div>
        </FormField>
      </FormSheet>
    </PageContainer>
  )
}
