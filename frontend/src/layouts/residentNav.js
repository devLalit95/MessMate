import {
  Bell,
  CalendarDays,
  ClipboardCheck,
  LayoutDashboard,
  ReceiptText,
  Settings,
  Users,
  Utensils,
  Vote,
  Wrench,
} from 'lucide-react'

export const RESIDENT_NAV_GROUPS = [
  {
    label: 'WORKSPACE',
    items: [
      {
        to: '/app',
        label: 'Overview',
        icon: LayoutDashboard,
        matches: ['/app', '/overview', '/dashboard'],
      },
    ],
  },
  {
    label: 'DAILY LIVING',
    items: [
      {
        to: '/meals',
        label: 'Meals & Menu',
        icon: Utensils,
        matches: ['/meals'],
      },
      {
        to: '/attendance',
        label: 'Attendance',
        icon: ClipboardCheck,
        matches: ['/attendance'],
      },
      {
        to: '/leave',
        label: 'Leave Requests',
        icon: CalendarDays,
        matches: ['/leave'],
      },
    ],
  },
  {
    label: 'FINANCES',
    items: [
      {
        to: '/payments',
        label: 'Billing & Payments',
        icon: ReceiptText,
        matches: ['/payments', '/payments/history'],
      },
    ],
  },
  {
    label: 'COMMUNITY',
    items: [
      {
        to: '/food-and-polls',
        label: 'Food & Feedback',
        icon: Vote,
        matches: ['/food-and-polls', '/voting', '/voting/feedback'],
      },
      {
        to: '/complaints',
        label: 'Maintenance',
        icon: Wrench,
        matches: ['/complaints'],
      },
      {
        to: '/guest-meals',
        label: 'Guest Meals',
        icon: Users,
        matches: ['/guest-meals'],
      },
    ],
  },
  {
    label: 'ACCOUNT',
    items: [
      {
        to: '/updates',
        label: 'Updates',
        icon: Bell,
        matches: ['/updates', '/notifications', '/announcements'],
      },
      {
        to: '/settings',
        label: 'Account Settings',
        icon: Settings,
        matches: ['/settings', '/profile'],
      },
    ],
  },
]

export const RESIDENT_NAV_ITEMS = RESIDENT_NAV_GROUPS.flatMap((group) => group.items)

export function isNavItemActive(item, pathname) {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  if (item.matches?.some((m) => normalized === m || normalized.startsWith(`${m}/`))) {
    return true
  }
  return normalized === item.to || normalized.startsWith(`${item.to}/`)
}

export function getResidentPageMeta(pathname) {
  const match = RESIDENT_NAV_ITEMS.find((item) => isNavItemActive(item, pathname))
  return match || { label: 'Overview', to: '/app' }
}
