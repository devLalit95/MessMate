import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { Check, MessageSquare, Vote } from 'lucide-react'
import { castFoodVote, listFoodPolls, listOwnFoodFeedback, submitFoodFeedback } from '../auth/api.js'
import { getApiErrorMessage } from '../auth/errors.js'
import { PageContainer, PageHeader, SectionHeader } from '../../components/layout/ResidentLayoutPrimitives.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import { AlertBanner, CardSkeleton, LoadingButton, Spinner } from '../../components/common/feedback.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import { Accordion, Button, FormField, Input, Select, TabPanel, Tabs, Textarea } from '../../components/ui/primitives.jsx'
import { StarRating } from '../../components/domain/community.jsx'
import { toast } from '../../components/ui/toast.js'
import './resident-food-polls.css'

const TABS = [
  { value: 'polls', label: 'Dish Polls' },
  { value: 'feedback', label: 'Meal Feedback' },
]

const MEALS = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
]

const todayIso = () => new Date().toISOString().slice(0, 10)
const dateFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
const formatDate = (date) => dateFormat.format(new Date(date))

function PollCard({ poll, status, vote }) {
  const showResults = poll.resultsPublished && poll.totalVotes !== null
  const canVote = poll.isOpen && (!poll.myVote || poll.allowVoteChange)
  const voteLabel = poll.myVote ? 'Switch vote' : 'Vote'
  const dateLabel = {
    Open: `Closes ${formatDate(poll.endDate)}`,
    Upcoming: `Opens ${formatDate(poll.startDate)} · Closes ${formatDate(poll.endDate)}`,
    Closed: `Closed ${formatDate(poll.endDate)}`,
  }[status]

  return (
    <li className="mm-card food-poll-card">
      <div className="food-poll-heading">
        <div className="min-w-0">
          <h3>{poll.title}</h3>
          <p className="food-polls-meta">
            {[poll.mealType, dateLabel].filter(Boolean).join(' · ')}
          </p>
        </div>
        <StatusBadge status={status === 'Open' ? 'open' : status.toLowerCase()} label={status} />
      </div>

      {poll.description && <p className="food-poll-description">{poll.description}</p>}

      <ul className="food-poll-options" aria-label={`Options for ${poll.title}`}>
        {poll.options.map((option) => {
          const selected = poll.myVote === option.optionId
          const busy =
            vote.isPending &&
            vote.variables?.pollId === poll.id &&
            vote.variables?.optionId === option.optionId
          const available = canVote && !selected && !vote.isPending
          const Row = poll.isOpen ? 'button' : 'div'
          const percent =
            showResults && poll.totalVotes ? Math.round((option.votes / poll.totalVotes) * 100) : 0
          const actionProps = poll.isOpen
            ? {
                type: 'button',
                tabIndex: canVote || selected ? 0 : -1,
                'aria-label': selected
                  ? `Your vote for ${option.label}`
                  : `${voteLabel} for ${option.label}`,
                'aria-pressed': selected,
                'aria-disabled': !available,
                'aria-busy': busy || undefined,
                onClick: () => {
                  if (available) vote.mutate({ pollId: poll.id, optionId: option.optionId })
                },
              }
            : {}

          return (
            <li key={option.optionId} className="food-poll-option" data-selected={selected}>
              {showResults && (
                <span
                  className="food-poll-fill"
                  style={{ '--vote-share': `${percent}%` }}
                  role="progressbar"
                  aria-label={`${option.label} vote share`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                  aria-valuetext={`${percent}% · ${option.votes} votes`}
                />
              )}
              <Row className="food-poll-option-row" {...actionProps}>
                <span className="food-poll-indicator" aria-hidden="true">
                  {busy ? <Spinner size="sm" /> : selected && <Check size={12} strokeWidth={2.5} />}
                </span>
                <span className="food-poll-option-label">
                  {option.label}
                  {selected && <small>Your vote</small>}
                </span>
                {showResults && (
                  <span className="food-poll-percentage mm-num" aria-hidden="true">
                    {percent}%
                  </span>
                )}
              </Row>
            </li>
          )
        })}
      </ul>

      <p className="food-poll-footer-meta">
        {showResults
          ? `${poll.totalVotes} ${poll.totalVotes === 1 ? 'vote' : 'votes'}`
          : 'Results shown after publication'}
        {poll.isOpen && ` · ${poll.allowVoteChange ? 'Vote changes allowed' : 'One final vote'}`}
      </p>
    </li>
  )
}

function DishPolls({ active }) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['voting', 'polls', 'resident'],
    queryFn: () => listFoodPolls({ limit: 50 }),
    enabled: active,
  })
  const vote = useMutation({
    mutationFn: ({ pollId, optionId }) => castFoodVote(pollId, optionId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['voting', 'polls'] })
      toast.success('Vote recorded')
    },
  })

  if (query.isLoading) {
    return (
      <div className="food-poll-list">
        <CardSkeleton lines={5} label="Loading dish polls…" />
        <CardSkeleton lines={5} />
      </div>
    )
  }

  const polls = query.data?.data?.polls ?? []
  const today = todayIso()
  const open = polls.filter((poll) => poll.isOpen)
  const upcoming = polls.filter((poll) => !poll.isOpen && poll.status === 'ACTIVE' && poll.startDate > today)
  const closed = polls.filter((poll) => !poll.isOpen && (poll.status !== 'ACTIVE' || poll.startDate <= today))
  const currentCount = open.length + upcoming.length

  return (
    <div className="food-polls-stack">
      {query.error && (
        <EmptyState
          variant="error"
          title="Could not load dish polls"
          description={getApiErrorMessage(query.error)}
          action={<Button variant="outline" size="sm" onClick={() => query.refetch()}>Retry</Button>}
        />
      )}

      {vote.error && (
        <AlertBanner tone="danger" title="Vote could not be recorded">
          {getApiErrorMessage(vote.error)}
        </AlertBanner>
      )}

      {!query.error && (
        <section aria-labelledby="active-food-polls">
          <SectionHeader id="active-food-polls" title="Active polls" />
          {currentCount === 0 ? (
            <EmptyState
              icon={Vote}
              title="No active polls right now"
              description="New dish polls published by the mess committee will appear here."
            />
          ) : (
            <ul
              className={`food-poll-list ${currentCount === 1 ? 'food-poll-list-single' : ''}`}
              aria-label="Current and upcoming polls"
            >
              {open.map((poll) => (
                <PollCard key={poll.id} poll={poll} status="Open" vote={vote} />
              ))}
              {upcoming.map((poll) => (
                <PollCard key={poll.id} poll={poll} status="Upcoming" vote={vote} />
              ))}
            </ul>
          )}
        </section>
      )}

      {closed.length > 0 && (
        <Accordion title="Past polls" badge={closed.length}>
          <ul className={`food-poll-list ${closed.length === 1 ? 'food-poll-list-single' : ''}`}>
            {closed.map((poll) => (
              <PollCard key={poll.id} poll={poll} status="Closed" vote={vote} />
            ))}
          </ul>
        </Accordion>
      )}
    </div>
  )
}

function MealFeedback({ active }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState(() => ({
    date: todayIso(),
    mealType: 'lunch',
    dishName: '',
    rating: 5,
    comment: '',
  }))
  const [mealFilter, setMealFilter] = useState('')
  const [ratingFilter, setRatingFilter] = useState('')

  const query = useQuery({
    queryKey: ['voting', 'feedback', 'own', mealFilter, ratingFilter],
    queryFn: () =>
      listOwnFoodFeedback({
        mealType: mealFilter || undefined,
        rating: ratingFilter ? Number(ratingFilter) : undefined,
        limit: 100,
      }),
    enabled: active,
  })

  const submit = useMutation({
    mutationFn: submitFoodFeedback,
    onSuccess: async () => {
      setForm((current) => ({ ...current, dishName: '', rating: 5, comment: '' }))
      await queryClient.invalidateQueries({ queryKey: ['voting', 'feedback'] })
      toast.success('Feedback submitted')
    },
  })

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const entries = query.data?.data?.feedback ?? []

  const submitFeedback = (event) => {
    event.preventDefault()
    submit.mutate({
      date: form.date,
      mealType: form.mealType,
      dishName: form.dishName.trim() || undefined,
      rating: form.rating,
      comment: form.comment.trim() || undefined,
    })
  }

  return (
    <div className="food-feedback-layout">
      <form className="mm-card mm-form-section food-feedback-card" onSubmit={submitFeedback}>
        <div className="mm-form-section-head">
          <h2>Rate a meal</h2>
          <p>Share your rating and optional notes on any served meal.</p>
        </div>

        {submit.error && (
          <AlertBanner tone="danger" title="Could not submit feedback">
            {getApiErrorMessage(submit.error)}
          </AlertBanner>
        )}

        <div className="mm-form-section-body">
          <div className="food-feedback-rating-row">
            <span className="mm-field-label">Your rating</span>
            <StarRating value={form.rating} size={24} onChange={(value) => setField('rating', value)} />
          </div>

          <div className="mm-form-row-2">
            <FormField label="Meal date" htmlFor="fb-date" required>
              <Input
                id="fb-date"
                type="date"
                value={form.date}
                onChange={(event) => setField('date', event.target.value)}
                required
              />
            </FormField>

            <FormField label="Meal" htmlFor="fb-meal" required>
              <Select
                id="fb-meal"
                value={form.mealType}
                onChange={(event) => setField('mealType', event.target.value)}
              >
                {MEALS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <FormField label="Dish name (optional)" htmlFor="fb-dish">
            <Input
              id="fb-dish"
              value={form.dishName}
              maxLength={100}
              placeholder="e.g., Paneer Butter Masala"
              onChange={(event) => setField('dishName', event.target.value)}
            />
          </FormField>

          <FormField label="Comments (optional)" htmlFor="fb-comment">
            <Textarea
              id="fb-comment"
              rows={3}
              value={form.comment}
              maxLength={1000}
              placeholder="Taste, portion size, or temperature notes"
              onChange={(event) => setField('comment', event.target.value)}
            />
          </FormField>
        </div>

        <div className="mm-form-section-actions">
          <LoadingButton
            className="mm-btn mm-btn-primary"
            type="submit"
            loading={submit.isPending}
            loadingText="Submitting…"
            disabled={!form.date || !form.rating}
          >
            Submit feedback
          </LoadingButton>
        </div>
      </form>

      <section className="min-w-0" aria-labelledby="food-feedback-history">
        <SectionHeader
          id="food-feedback-history"
          title="Your feedback history"
          actions={
            <div className="food-feedback-filters">
              <Select
                aria-label="Filter feedback by meal"
                value={mealFilter}
                onChange={(event) => setMealFilter(event.target.value)}
              >
                <option value="">All meals</option>
                {MEALS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Filter feedback by rating"
                value={ratingFilter}
                onChange={(event) => setRatingFilter(event.target.value)}
              >
                <option value="">All ratings</option>
                {[5, 4, 3, 2, 1].map((value) => (
                  <option key={value} value={value}>
                    {value} {value === 1 ? 'star' : 'stars'}
                  </option>
                ))}
              </Select>
            </div>
          }
        />

        {query.isLoading && <CardSkeleton lines={4} label="Loading feedback…" />}

        {query.error && (
          <EmptyState
            variant="error"
            title="Could not load feedback history"
            description={getApiErrorMessage(query.error)}
            action={<Button variant="outline" size="sm" onClick={() => query.refetch()}>Retry</Button>}
          />
        )}

        {!query.isLoading && !query.error && entries.length === 0 && (
          <EmptyState
            icon={MessageSquare}
            variant={mealFilter || ratingFilter ? 'filtered' : 'empty'}
            title={mealFilter || ratingFilter ? 'No matching feedback' : 'No meal feedback yet'}
            description={
              mealFilter || ratingFilter
                ? 'Try clearing your meal or rating filters.'
                : 'Your submitted meal ratings and comments will appear here.'
            }
            action={
              (mealFilter || ratingFilter) && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setMealFilter('')
                    setRatingFilter('')
                  }}
                >
                  Clear filters
                </Button>
              )
            }
          />
        )}

        {!query.isLoading && !query.error && entries.length > 0 && (
          <ul className="food-feedback-list">
            {entries.map((entry) => (
              <li key={entry.id} className="mm-card food-feedback-item">
                <div className="food-feedback-entry">
                  <div className="min-w-0">
                    <span className="food-feedback-title">{entry.dishName || entry.mealType}</span>
                    <p className="food-polls-meta">
                      {[entry.dishName && entry.mealType, formatDate(entry.date)].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <StarRating value={entry.rating} size={15} readOnly />
                </div>
                {entry.comment && <p className="food-feedback-comment-text">{entry.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export default function ResidentFoodPollsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const active = searchParams.get('tab') === 'feedback' ? 'feedback' : 'polls'

  const selectTab = (value) => {
    if (value === active) return
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (value === 'feedback') next.set('tab', 'feedback')
      else next.delete('tab')
      return next
    }, { preventScrollReset: true })
  }

  return (
    <PageContainer>
      <PageHeader
        title="Food & Feedback"
        description="Vote on upcoming dish polls and share ratings on meals you have tried."
      />

      <Tabs
        tabs={TABS}
        value={active}
        onChange={selectTab}
        idPrefix="food-polls"
        label="Food & Feedback sections"
      />

      <TabPanel value="polls" active={active}>
        <DishPolls active={active === 'polls'} />
      </TabPanel>

      <TabPanel value="feedback" active={active}>
        <MealFeedback active={active === 'feedback'} />
      </TabPanel>
    </PageContainer>
  )
}
