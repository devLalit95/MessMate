import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { LogOut, Monitor, Moon, Sun } from 'lucide-react'
import {
  changePassword,
  getOwnResidentProfile,
  logout,
  updateOwnResidentProfile,
} from '../auth/api.js'
import { useAuthStore } from '../auth/authStore.js'
import { getApiErrorMessage } from '../auth/errors.js'
import { useTheme } from '../../hooks/useTheme.js'
import { PageContainer, PageHeader } from '../../components/layout/ResidentLayoutPrimitives.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import Money from '../../components/common/Money.jsx'
import { Avatar, DetailList } from '../../components/common/data.jsx'
import { AlertBanner, CardSkeleton, LoadingButton } from '../../components/common/feedback.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import {
  Button,
  Divider,
  FormField,
  Input,
  TabPanel,
  Tabs,
} from '../../components/ui/primitives.jsx'
import { toast } from '../../components/ui/toast.js'
import './resident-settings.css'

const TABS = [
  { value: 'profile', label: 'Profile' },
  { value: 'security', label: 'Security' },
  { value: 'preferences', label: 'Preferences' },
]

const profileSchema = z
  .object({
    phone: z.string().trim().max(30, 'Phone number is too long'),
    address: z.string().trim().max(500, 'Address must be 500 characters or fewer'),
    emergencyName: z.string().trim(),
    emergencyPhone: z.string().trim(),
    emergencyRelationship: z.string().trim(),
  })
  .refine(
    (values) =>
      !values.emergencyName &&
      !values.emergencyPhone &&
      !values.emergencyRelationship
        ? true
        : Boolean(
            values.emergencyName &&
              values.emergencyPhone &&
              values.emergencyRelationship,
          ),
    { path: ['emergencyName'], message: 'Complete all emergency contact fields or clear all three' },
  )

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(12, 'Use at least 12 characters')
      .refine((value) => new TextEncoder().encode(value).length <= 72, {
        message: 'Password must be at most 72 bytes',
      }),
    confirmation: z.string(),
  })
  .refine((values) => values.newPassword === values.confirmation, {
    path: ['confirmation'],
    message: 'Passwords do not match',
  })

function ProfileSection() {
  const queryClient = useQueryClient()
  const { data: resident, isLoading, error, refetch } = useQuery({
    queryKey: ['residents', 'me'],
    queryFn: getOwnResidentProfile,
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      phone: '',
      address: '',
      emergencyName: '',
      emergencyPhone: '',
      emergencyRelationship: '',
    },
  })

  useEffect(() => {
    if (resident) {
      reset({
        phone: resident.phone ?? '',
        address: resident.address ?? '',
        emergencyName: resident.emergencyContact?.name ?? '',
        emergencyPhone: resident.emergencyContact?.phone ?? '',
        emergencyRelationship: resident.emergencyContact?.relationship ?? '',
      })
    }
  }, [resident, reset])

  const mutation = useMutation({
    mutationFn: (values) => {
      const details = {
        phone: values.phone,
        address: values.address,
      }
      if (values.emergencyName || values.emergencyPhone || values.emergencyRelationship) {
        details.emergencyContact = {
          name: values.emergencyName,
          phone: values.emergencyPhone,
          relationship: values.emergencyRelationship,
        }
      } else {
        details.emergencyContact = null
      }
      return updateOwnResidentProfile(details)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['residents', 'me'] })
      toast.success('Profile updated')
    },
  })

  if (isLoading) return <CardSkeleton lines={6} label="Loading profile…" />
  if (error) {
    return (
      <EmptyState
        variant="error"
        title="Could not load profile"
        description={getApiErrorMessage(error)}
        action={<Button variant="outline" size="sm" onClick={() => refetch()}>Retry</Button>}
      />
    )
  }
  if (!resident) return null

  return (
    <div className="resident-settings-stack">
      {/* Identity & admin-controlled fields */}
      <section className="resident-settings-section" aria-labelledby="settings-identity-heading">
        <div className="resident-settings-identity">
          <Avatar name={resident.fullName} size="lg" tone="success" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="settings-identity-heading" className="resident-settings-name">
                {resident.fullName}
              </h2>
              <StatusBadge status={resident.status} />
            </div>
            <p className="mm-hint m-0 mt-1">{resident.email}</p>
          </div>
        </div>

        <div className="resident-settings-readonly">
          <div className="resident-settings-readonly-head">
            <h3>Property &amp; tenancy details</h3>
            <span className="mm-hint">Managed by administrator (read-only)</span>
          </div>
          <DetailList
            items={[
              {
                label: 'Room allocation',
                value: resident.roomNumber ? `Room ${resident.roomNumber}` : 'Not allocated',
              },
              { label: 'Joining date', value: resident.joiningDate || 'Not set' },
              {
                label: 'Monthly rent',
                value: resident.monthlyRent != null ? <Money value={resident.monthlyRent} /> : 'Not set',
              },
              { label: 'Email', value: resident.email },
            ]}
          />
        </div>
      </section>

      <Divider />

      {/* Editable contact details */}
      <form
        className="resident-settings-section resident-settings-form"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        noValidate
      >
        <div>
          <h2 className="resident-settings-heading">Contact details</h2>
          <p className="resident-settings-sub">
            Keep your phone number, address, and emergency contact up to date.
          </p>
        </div>

        {mutation.error && (
          <AlertBanner tone="danger" title="Could not save profile">
            {getApiErrorMessage(mutation.error)}
          </AlertBanner>
        )}

        <div className="mm-form-row-2">
          <FormField
            label="Phone number"
            htmlFor="prof-phone"
            error={errors.phone?.message}
          >
            <Input
              id="prof-phone"
              type="tel"
              {...register('phone')}
              invalid={Boolean(errors.phone)}
            />
          </FormField>

          <FormField
            label="Address"
            htmlFor="prof-address"
            error={errors.address?.message}
          >
            <Input
              id="prof-address"
              type="text"
              {...register('address')}
              invalid={Boolean(errors.address)}
            />
          </FormField>
        </div>

        <fieldset className="resident-settings-fieldset">
          <legend>Emergency contact</legend>
          <div className="mm-form-row-3">
            <FormField
              label="Contact name"
              htmlFor="prof-em-name"
              error={errors.emergencyName?.message}
            >
              <Input
                id="prof-em-name"
                type="text"
                {...register('emergencyName')}
                invalid={Boolean(errors.emergencyName)}
              />
            </FormField>
            <FormField
              label="Contact phone"
              htmlFor="prof-em-phone"
              error={errors.emergencyPhone?.message}
            >
              <Input
                id="prof-em-phone"
                type="tel"
                {...register('emergencyPhone')}
                invalid={Boolean(errors.emergencyPhone)}
              />
            </FormField>
            <FormField
              label="Relationship"
              htmlFor="prof-em-rel"
              error={errors.emergencyRelationship?.message}
            >
              <Input
                id="prof-em-rel"
                type="text"
                placeholder="Parent, sibling, guardian"
                {...register('emergencyRelationship')}
                invalid={Boolean(errors.emergencyRelationship)}
              />
            </FormField>
          </div>
        </fieldset>

        <div>
          <LoadingButton
            type="submit"
            className="mm-btn mm-btn-primary"
            loading={mutation.isPending}
            loadingText="Saving…"
          >
            Save changes
          </LoadingButton>
        </div>
      </form>
    </div>
  )
}

function SecuritySection() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const setUser = useAuthStore((state) => state.setUser)
  const clearUser = useAuthStore((state) => state.clearUser)
  const setLoggingOut = useAuthStore((state) => state.setLoggingOut)
  const isLoggingOut = useAuthStore((state) => state.isLoggingOut)
  const [logoutError, setLogoutError] = useState('')

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(passwordSchema) })

  const passwordMutation = useMutation({
    mutationFn: ({ currentPassword, newPassword }) =>
      changePassword({ currentPassword, newPassword }),
    onSuccess: (result) => {
      if (result?.user) {
        setUser(result.user)
        queryClient.setQueryData(['auth', 'me'], result)
      }
      reset()
      toast.success('Password updated')
    },
  })

  const signOut = async () => {
    setLogoutError('')
    setLoggingOut(true)
    try {
      await Promise.all([logout(), queryClient.cancelQueries()])
      clearUser()
      queryClient.clear()
      navigate('/login', { replace: true })
    } catch (requestError) {
      setLoggingOut(false)
      setLogoutError(getApiErrorMessage(requestError))
    }
  }

  return (
    <div className="resident-settings-stack">
      <form
        className="resident-settings-section resident-settings-form"
        onSubmit={handleSubmit(({ currentPassword, newPassword }) =>
          passwordMutation.mutate({ currentPassword, newPassword }),
        )}
        noValidate
      >
        <div>
          <h2 className="resident-settings-heading">Change password</h2>
          <p className="resident-settings-sub">
            Choose a strong password of at least 12 characters.
          </p>
        </div>

        {passwordMutation.error && (
          <AlertBanner tone="danger" title="Could not update password">
            {getApiErrorMessage(passwordMutation.error)}
          </AlertBanner>
        )}

        <FormField
          label="Current password"
          htmlFor="sec-current-pw"
          required
          error={errors.currentPassword?.message}
        >
          <Input
            id="sec-current-pw"
            type="password"
            autoComplete="current-password"
            {...register('currentPassword')}
            invalid={Boolean(errors.currentPassword)}
          />
        </FormField>

        <div className="mm-form-row-2">
          <FormField
            label="New password"
            htmlFor="sec-new-pw"
            required
            hint="12–72 characters"
            error={errors.newPassword?.message}
          >
            <Input
              id="sec-new-pw"
              type="password"
              autoComplete="new-password"
              {...register('newPassword')}
              invalid={Boolean(errors.newPassword)}
            />
          </FormField>

          <FormField
            label="Confirm new password"
            htmlFor="sec-confirm-pw"
            required
            error={errors.confirmation?.message}
          >
            <Input
              id="sec-confirm-pw"
              type="password"
              autoComplete="new-password"
              {...register('confirmation')}
              invalid={Boolean(errors.confirmation)}
            />
          </FormField>
        </div>

        <div>
          <LoadingButton
            type="submit"
            className="mm-btn mm-btn-primary"
            loading={passwordMutation.isPending}
            loadingText="Updating…"
          >
            Update password
          </LoadingButton>
        </div>
      </form>

      <Divider />

      <section className="resident-settings-section resident-settings-form" aria-labelledby="settings-session-heading">
        <div>
          <h2 id="settings-session-heading" className="resident-settings-heading">Session</h2>
          <p className="resident-settings-sub">
            Sign out of MessMate on this browser.
          </p>
        </div>

        {logoutError && (
          <AlertBanner tone="danger" title="Sign out failed">
            {logoutError}
          </AlertBanner>
        )}

        <div>
          <LoadingButton
            type="button"
            className="mm-btn mm-btn-destructive"
            loading={isLoggingOut}
            loadingText="Signing out…"
            onClick={signOut}
          >
            <LogOut size={15} aria-hidden="true" />
            <span>Log out</span>
          </LoadingButton>
        </div>
      </section>
    </div>
  )
}

function PreferencesSection() {
  const { mode, theme, setTheme } = useTheme()

  const options = [
    {
      value: 'light',
      label: 'Light',
      description: 'Warm off-white background with olive accents',
      icon: Sun,
    },
    {
      value: 'dark',
      label: 'Dark',
      description: 'Low-glare dark moss surfaces for evening viewing',
      icon: Moon,
    },
    {
      value: 'system',
      label: 'System',
      description: `Matches your OS setting (currently ${theme})`,
      icon: Monitor,
    },
  ]

  return (
    <div className="resident-settings-stack">
      <section className="resident-settings-section resident-settings-form" aria-labelledby="settings-theme-heading">
        <div>
          <h2 id="settings-theme-heading" className="resident-settings-heading">Appearance</h2>
          <p className="resident-settings-sub">
            Select how MessMate looks on this device.
          </p>
        </div>

        <div className="resident-theme-options" role="radiogroup" aria-label="Theme preference">
          {options.map(({ value, label, description, icon: Icon }) => {
            const active = mode === value
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                className="resident-theme-option"
                data-active={active ? 'true' : undefined}
                onClick={() => setTheme(value)}
              >
                <span className="resident-theme-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <span className="resident-theme-copy">
                  <strong>{label}</strong>
                  <small>{description}</small>
                </span>
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}

export function ResidentSettingsPage({ defaultTab = 'profile' }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab')
  const activeTab =
    rawTab === 'security' || rawTab === 'preferences' || rawTab === 'profile'
      ? rawTab
      : defaultTab

  const selectTab = (next) => {
    if (next === activeTab) return
    setSearchParams((curr) => {
      const params = new URLSearchParams(curr)
      if (next === 'profile') params.delete('tab')
      else params.set('tab', next)
      return params
    }, { preventScrollReset: true })
  }

  return (
    <PageContainer narrow>
      <PageHeader
        title="Account Settings"
        description="Manage your contact profile, password, session, and display theme."
      />

      <Tabs
        tabs={TABS}
        value={activeTab}
        onChange={selectTab}
        idPrefix="resident-settings"
        label="Account Settings sections"
      />

      <TabPanel value="profile" active={activeTab}>
        <ProfileSection />
      </TabPanel>

      <TabPanel value="security" active={activeTab}>
        <SecuritySection />
      </TabPanel>

      <TabPanel value="preferences" active={activeTab}>
        <PreferencesSection />
      </TabPanel>
    </PageContainer>
  )
}
