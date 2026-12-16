import { CardSkeleton, LoadingButton } from '../../components/common/feedback.jsx';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createFoodPoll,
  listFoodFeedback,
  listFoodPolls,
  publishFoodPollResults,
  updateFoodPoll,
} from '../auth/api.js';
import { getApiErrorMessage } from '../auth/errors.js';
import './voting.css';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function formatStars(rating) {
  return `${'★'.repeat(rating)}${'☆'.repeat(5 - rating)} (${rating}/5)`;
}

export function VotingPage() {
  const queryClient = useQueryClient();

  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const [pollForm, setPollForm] = useState({
    title: '',
    description: '',
    mealType: 'lunch',
    optionsText: '',
    startDate: todayIso(),
    endDate: todayIso(),
    allowVoteChange: false,
  });

  const [feedbackMealType, setFeedbackMealType] = useState('');
  const [feedbackRating, setFeedbackRating] = useState('');

  const pollsQuery = useQuery({
    queryKey: ['voting', 'polls', 'admin'],
    queryFn: () => listFoodPolls({ limit: 50 }),
  });

  const feedbackQuery = useQuery({
    queryKey: [
      'voting',
      'feedback',
      'admin',
      feedbackMealType,
      feedbackRating,
    ],
    queryFn: () => {
      const params = {
        mealType: feedbackMealType || undefined,
        rating: feedbackRating ? Number(feedbackRating) : undefined,
        limit: 100,
      };
      return listFoodFeedback(params);
    },
  });

  const refreshVoting = async () => {
    await queryClient.invalidateQueries({ queryKey: ['voting'] });
  };

  const createPollMutation = useMutation({
    mutationFn: createFoodPoll,
    onSuccess: async () => {
      setPollForm({
        title: '',
        description: '',
        mealType: 'lunch',
        optionsText: '',
        startDate: todayIso(),
        endDate: todayIso(),
        allowVoteChange: false,
      });
      setActionError('');
      setActionSuccess('Food poll created.');
      await refreshVoting();
    },
    onError: (error) => {
      setActionSuccess('');
      setActionError(getApiErrorMessage(error));
    },
  });

  const updatePollMutation = useMutation({
    mutationFn: ({ pollId, details }) => updateFoodPoll(pollId, details),
    onSuccess: async () => {
      setActionError('');
      setActionSuccess('Food poll updated.');
      await refreshVoting();
    },
    onError: (error) => {
      setActionSuccess('');
      setActionError(getApiErrorMessage(error));
    },
  });

  const publishResultsMutation = useMutation({
    mutationFn: publishFoodPollResults,
    onSuccess: async () => {
      setActionError('');
      setActionSuccess('Poll results published.');
      await refreshVoting();
    },
    onError: (error) => {
      setActionSuccess('');
      setActionError(getApiErrorMessage(error));
    },
  });

  const polls = pollsQuery.data?.data.polls ?? [];
  const feedbackItems = feedbackQuery.data?.data.feedback ?? [];
  const ratingSummary = feedbackQuery.data?.data.summary;
  const parsedOptions = pollForm.optionsText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <main className="app-shell">
      <header className="app-header">
        <Link className="brand" to="/app">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>MessMate</span>
        </Link>
        <Link className="button button-secondary" to="/app">Dashboard</Link>
      </header>

      <section className="content-panel voting-page">
        <div className="voting-heading">
          <p className="eyebrow">Administration</p>
          <h1>Dish voting and feedback</h1>
          <p className="muted-copy">
            Create dish polls, publish voting results, and review resident food ratings separately.
          </p>
        </div>

        {actionError && <p className="form-error" role="alert">{actionError}</p>}
        {actionSuccess && <p className="voting-success" role="status">{actionSuccess}</p>}

        <form
          className="voting-panel"
          onSubmit={(event) => {
            event.preventDefault();
            createPollMutation.mutate({
              title: pollForm.title,
              description: pollForm.description.trim() || undefined,
              mealType: pollForm.mealType || undefined,
              options: parsedOptions,
              startDate: pollForm.startDate,
              endDate: pollForm.endDate,
              allowVoteChange: pollForm.allowVoteChange,
            });
          }}
        >
          <div>
            <p className="eyebrow">New poll</p>
            <h2>Create food poll</h2>
          </div>
          <div className="voting-grid">
            <label className="field">
              <span>Poll title</span>
              <input
                type="text"
                minLength="3"
                maxLength="150"
                value={pollForm.title}
                onChange={(event) =>
                  setPollForm((current) => ({ ...current, title: event.target.value }))
                }
                placeholder="Sunday Special Lunch"
                required
              />
            </label>
            <label className="field">
              <span>Meal type</span>
              <select
                value={pollForm.mealType}
                onChange={(event) =>
                  setPollForm((current) => ({ ...current, mealType: event.target.value }))
                }
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
              </select>
            </label>
            <label className="field">
              <span>Start date</span>
              <input
                type="date"
                value={pollForm.startDate}
                onChange={(event) =>
                  setPollForm((current) => ({ ...current, startDate: event.target.value }))
                }
                required
              />
            </label>
            <label className="field">
              <span>End date</span>
              <input
                type="date"
                value={pollForm.endDate}
                onChange={(event) =>
                  setPollForm((current) => ({ ...current, endDate: event.target.value }))
                }
                required
              />
            </label>
            <label className="field voting-full-field">
              <span>Dish options (one per line, 2–15 options)</span>
              <textarea
                rows="4"
                value={pollForm.optionsText}
                onChange={(event) =>
                  setPollForm((current) => ({ ...current, optionsText: event.target.value }))
                }
                placeholder={'Paneer Butter Masala\nChole Bhature\nVeg Biryani'}
                required
              />
            </label>
            <label className="field voting-full-field">
              <span>Description (optional)</span>
              <textarea
                rows="2"
                maxLength="500"
                value={pollForm.description}
                onChange={(event) =>
                  setPollForm((current) => ({ ...current, description: event.target.value }))
                }
              />
            </label>
            <label className="voting-checkbox voting-full-field">
              <input
                type="checkbox"
                checked={pollForm.allowVoteChange}
                onChange={(event) =>
                  setPollForm((current) => ({
                    ...current,
                    allowVoteChange: event.target.checked,
                  }))
                }
              />
              <span>Allow residents to change their vote before the deadline</span>
            </label>
          </div>
          <LoadingButton loading={createPollMutation.isPending} loadingText="Creating…"
            className="button button-primary"
            disabled={
              createPollMutation.isPending ||
              parsedOptions.length < 2 ||
              pollForm.endDate < pollForm.startDate
            }
            type="submit"
          >
            Create poll
          </LoadingButton>
        </form>

        <div className="voting-panel">
          <div>
            <p className="eyebrow">Dish voting</p>
            <h2>All food polls</h2>
          </div>
          {pollsQuery.isLoading && <CardSkeleton label="Loading polls…" />}
          {!pollsQuery.isLoading && polls.length === 0 && (
            <div className="empty-state">No polls are available right now.</div>
          )}
          {polls.length > 0 && (
            <ul className="voting-list">
              {polls.map((poll) => (
                <li className="voting-card" key={poll.id}>
                  <div className="voting-card-header">
                    <div>
                      <p className="eyebrow">
                        {poll.startDate} – {poll.endDate}
                        {poll.mealType ? ` · ${poll.mealType}` : ''}
                      </p>
                      <h3>{poll.title}</h3>
                    </div>
                    <span
                      className={`status-badge status-${poll.status === 'ACTIVE' ? 'published' : 'cancelled'}`}
                    >
                      {poll.status}
                    </span>
                  </div>
                  {poll.description && <p className="muted-copy">{poll.description}</p>}
                  <p className="muted-copy">
                    {poll.allowVoteChange ? 'Vote changes allowed' : 'Single final vote'} ·{' '}
                    {poll.resultsPublished ? 'Results published' : 'Results hidden from residents'}
                    {poll.totalVotes !== null ? ` · Total votes: ${poll.totalVotes}` : ''}
                  </p>

                  <ul className="voting-options">
                    {poll.options.map((option) => {
                      return (
                        <li className="voting-option-row" key={option.optionId}>
                          <div className="voting-option-top">
                            <strong>{option.label}</strong>
                            {option.votes !== null && <span>{option.votes} votes</span>}
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="voting-actions">
                    {!poll.resultsPublished && (
                      <LoadingButton
                        className="button button-primary"
                        loading={publishResultsMutation.isPending && publishResultsMutation.variables === poll.id}
                        loadingText="Publishing…"
                        disabled={publishResultsMutation.isPending}
                        onClick={() => publishResultsMutation.mutate(poll.id)}
                        type="button"
                      >
                        Publish results
                      </LoadingButton>
                    )}
                    {poll.status === 'ACTIVE' ? (
                      <LoadingButton
                        className="button button-secondary"
                        loading={updatePollMutation.isPending && updatePollMutation.variables?.pollId === poll.id}
                        loadingText="Closing…"
                        disabled={updatePollMutation.isPending}
                        onClick={() =>
                          updatePollMutation.mutate({
                            pollId: poll.id,
                            details: { status: 'CLOSED' },
                          })
                        }
                        type="button"
                      >
                        Close poll
                      </LoadingButton>
                    ) : (
                      <LoadingButton
                        className="button button-secondary"
                        loading={updatePollMutation.isPending && updatePollMutation.variables?.pollId === poll.id}
                        loadingText="Reopening…"
                        disabled={updatePollMutation.isPending}
                        onClick={() =>
                          updatePollMutation.mutate({
                            pollId: poll.id,
                            details: { status: 'ACTIVE' },
                          })
                        }
                        type="button"
                      >
                        Reopen poll
                      </LoadingButton>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="voting-panel">
          <div>
            <p className="eyebrow">Ratings &amp; feedback</p>
            <h2>Resident food feedback</h2>
          </div>

          {ratingSummary && (
            <dl className="voting-summary-grid">
              <div>
                <dt>Total feedback</dt>
                <dd>{ratingSummary.totalFeedback}</dd>
              </div>
              <div>
                <dt>Average rating</dt>
                <dd>{ratingSummary.averageRating} / 5</dd>
              </div>
              <div>
                <dt>Breakfast avg</dt>
                <dd>{ratingSummary.byMealType.breakfast.averageRating} ({ratingSummary.byMealType.breakfast.count})</dd>
              </div>
              <div>
                <dt>Lunch avg</dt>
                <dd>{ratingSummary.byMealType.lunch.averageRating} ({ratingSummary.byMealType.lunch.count})</dd>
              </div>
              <div>
                <dt>Dinner avg</dt>
                <dd>{ratingSummary.byMealType.dinner.averageRating} ({ratingSummary.byMealType.dinner.count})</dd>
              </div>
            </dl>
          )}

          <div className="voting-filters">
            <label className="field">
              <span>Meal type</span>
              <select
                value={feedbackMealType}
                onChange={(event) => setFeedbackMealType(event.target.value)}
              >
                <option value="">All meals</option>
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
              </select>
            </label>
            <label className="field">
              <span>Rating</span>
              <select
                value={feedbackRating}
                onChange={(event) => setFeedbackRating(event.target.value)}
              >
                <option value="">All ratings</option>
                <option value="5">5 stars</option>
                <option value="4">4 stars</option>
                <option value="3">3 stars</option>
                <option value="2">2 stars</option>
                <option value="1">1 star</option>
              </select>
            </label>
          </div>

          {feedbackQuery.isLoading && <CardSkeleton label="Loading feedback…" />}
          {!feedbackQuery.isLoading && feedbackItems.length === 0 && (
            <div className="empty-state">No food feedback matches these filters.</div>
          )}
          {feedbackItems.length > 0 && (
            <ul className="voting-list">
              {feedbackItems.map((item) => (
                <li className="voting-card" key={item.id}>
                  <div className="voting-card-header">
                    <div>
                      {item.residentName && <p className="eyebrow">{item.residentName}</p>}
                      <h3>
                        {item.date} · {item.mealType}
                        {item.dishName ? ` (${item.dishName})` : ''}
                      </h3>
                    </div>
                    <span className="voting-stars">{formatStars(item.rating)}</span>
                  </div>
                  {item.comment && <p className="muted-copy">{item.comment}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
