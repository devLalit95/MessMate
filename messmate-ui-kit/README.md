# MessMate Complete UI Kit ("home kitchen")

Oat paper, leaf green, clay and turmeric. Serif headings (Fraunces), IBM Plex Sans body, soft 14px cards.
Tested: `theme.css` + `components.css` compile with Tailwind v4.

## 1. What is in the kit

```
design/components-preview.html   LATEST visual reference: every component, sidebar, navbar, dark mode (open in a browser)
design/theme-preview.html        original theme preview
AGENT-PROMPT.md                  copy-paste prompts for your coding agent (phases A to D)

src/styles/theme.css             Tailwind v4 + shadcn tokens (light + dark)
src/styles/theme.v3.css          same tokens for Tailwind v3
src/styles/tailwind.config.v3.snippet.js   v3 only
src/styles/components.css        cards, pills, ticket, ledger, tables, admin + resident layouts
src/styles/components.extra.css  tabs, forms, dialogs, menus, timeline, calendar, poll, steppers, charts, states...
src/hooks/useTheme.js, useDebounce.js
src/layouts/AppShell.jsx         admin: collapsible sidebar, breadcrumbs, search, bell, profile menu, theme toggle
src/layouts/ResidentShell.jsx    resident: bottom tab bar on mobile, top nav on desktop
src/components/index.js          barrel: import { DataTable, ConfirmDialog, ... } from '@/components'
src/components/common/           StatCard StatusBadge Money MealTicket BillCard PageHeader EmptyState Notice
                                 navigation  forms  feedback  dialogs  data  menus  states  charts
src/components/domain/           kitchen  finance  community  reports
src/components/guards.jsx        ProtectedRoute RoleGate ErrorBoundary
scripts/find-hardcoded-colors.sh
```

## 2. Install (10 minutes)

Check your Tailwind version: `grep tailwindcss frontend/package.json` (`^4` or `^3`).

```bash
cd frontend
git checkout -b feat/messmate-theme        # so you can roll back
npm i @fontsource-variable/fraunces @fontsource/ibm-plex-sans lucide-react date-fns react-router-dom
```

`src/main.jsx` (top of file):

```js
import '@fontsource-variable/fraunces'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import './index.css'
```

Copy the kit's `src/` folders into `frontend/src/` (merge, do not delete anything), then:

**Tailwind v4** — `src/index.css`:
```css
@import "tailwindcss";
@import "./styles/theme.css";
@import "./styles/components.css";
@import "./styles/components.extra.css";
```
Delete the old `:root { ... }`, `.dark { ... }` and `@theme inline` blocks that shadcn generated, otherwise they override the new values.

**Tailwind v3** — `src/index.css`:
```css
@tailwind base; @tailwind components; @tailwind utilities;
@import "./styles/theme.v3.css";        /* put @import lines first if your bundler complains */
@import "./styles/components.css";
@import "./styles/components.extra.css";
```
and merge `tailwind.config.v3.snippet.js` into `tailwind.config.js` (`darkMode: 'class'`). Remove the old `:root`/`.dark` variable blocks.

Finally paste `index.html.snippet.html` into `<head>` of `index.html`.

The moment tokens are replaced, every shadcn component (Button, Input, Dialog, Select, Tabs, Table...) is restyled. No per-component edits are needed for those.

## 3. Colour reference

| Token | Light | Dark | Used for |
|---|---|---|---|
| background | #F2EEE3 | #1A1D16 | page |
| foreground | #2B2A22 | #ECE8D9 | text |
| card / popover | #FAF8F2 | #23271E | surfaces |
| primary | #4F6F3A | #9BBF7E | main buttons, active states |
| secondary / muted | #E8E3D4 | #2E3328 | table headers, hover, progress track |
| muted-foreground | #6A6656 | #A9A790 | secondary text |
| accent | #DCE5CC | #2C3A22 | menu hover, selected row |
| destructive / danger | #B5573A | #D98466 | overdue, delete, errors |
| border / input | #D8D2BF | #384030 | all borders |
| ring | #4F6F3A | #9BBF7E | focus |
| success (+soft, ink) | #4F6F3A #DCE5CC #34502A | #9BBF7E #2C3A22 #B9D8A0 | paid, approved, present |
| warning | #CC9A2E #F3E5BA #7A5806 | #E0B54F #4A3E17 #EBCB78 | partial, pending, notices |
| danger | #B5573A #F1D9CC #8F3A22 | #D98466 #43271B #EDA68E | overdue, rejected |
| info | #476A80 #D6E2E8 #35566B | #8DB2C6 #22343F #AECBDA | under review, dinner |
| chart-1..5 | #4F6F3A #CC9A2E #B5573A #476A80 #8A8F5A | #9BBF7E #E0B54F #D98466 #8DB2C6 #B7BC86 | Recharts series |

Tailwind classes: `bg-success-soft text-success-ink`, `bg-warning`, `text-danger`, `border-border`, `font-serif`, etc.
Recharts: `stroke="var(--chart-1)"` (v4) or `hsl(var(--chart-1))` (v3).

## 4. Component catalog

Import everything from one place: `import { DataTable, ConfirmDialog, MoneyInput } from '@/components'`.
Kit components need only React, react-router-dom, lucide-react and date-fns. They do not require specific shadcn files, so nothing breaks if your shadcn setup differs. Keep using shadcn `Button`, `Select`, `Popover`, `Calendar` etc. elsewhere; they pick up the same tokens. `mm-btn` classes inside the kit look identical to the themed Button.

**Rules that apply to all components:** money is always a decimal string from the API; percentages, balances and statuses are computed on the backend; the UI never calculates money; cutoffs, ownership and permissions are enforced by the server (UI states such as `locked` are only hints).

| Group | Components (key props) |
|---|---|
| Layout | `AppShell` (nav, user, breadcrumbs, search, notifications, profileLinks), `ResidentShell` (nav), `PageHeader` (title, description, actions) |
| Navigation | `Breadcrumbs` (items, as), `Tabs` (tabs, value, onChange) + `TabPanel`, `SegmentedControl` (options, value, onChange), `DayPicker` (value, onChange), `Pagination` (page, pageSize, total, onPageChange) |
| Filters and forms | `FormField` (label, hint, error), `Input`, `SearchInput`, `FilterBar`, `FilterChips`, `MoneyInput` (string value), `PhoneInput`, `PasswordInput` (showStrength), `DateRangeFilter` (from, to), `FileDropzone` (accept, maxSizeMB), `ImageUploader` (files, max), `CheckField`, `SwitchField`, `RadioCards` |
| Feedback | `AlertBanner` (tone, title, action), `Spinner`, `Skeleton`, `TableSkeleton`, `CardSkeleton`, `ErrorState` (onRetry), `Tip`, `EmptyState`, `Notice` |
| Dialogs | `Modal`, `ConfirmDialog` (replaces confirm()), `ReasonDialog` (mandatory reason for reversals, overrides, rejections), `FormSheet` (side form) |
| Data | `DataTable` (columns, data, sort, selectable, bulkActions, pagination, loading, empty), `Avatar`, `Tag`, `DetailList`, `InfoRow`, `ListRow`, `Timeline`, `NotificationList`, `StatCard`, `StatusBadge`, `Money` |
| Menus | `Dropdown`, `DropdownItem`, `ProfileMenu`, `NotificationBell` |
| Kitchen | `MealTicket`, `MealTypeBadge`, `WeeklyMenuGrid`, `AttendanceCalendar`, `AttendanceToggle`, `CutoffCountdown`, `ExpectedMealsCard`, `GuestMealCounter`, `MenuEditor` |
| Payments, expenses | `BillCard`, `PaymentMethodSelect`, `PaymentHistoryList`, `ReceiptButton`, `DueBanner`, `PaymentAllocationTable`, `Stepper` / `BillGenerationStepper`, `ExpenseCard`, `ExpensePaymentList`, `CategoryBadge` |
| Community | `PollCard`, `StarRating`, `FeedbackForm`, `AnnouncementCard`, `ComplaintCard`, `PriorityBadge`, `LeaveRequestCard`, `LeaveRangeCalendar` |
| Charts, reports | `ChartCard`, `GroupedBarChart`, `LineTrendChart`, `DonutChart`, `ReportFilterPanel`, `ExportButtons` |
| Auth, system | `AuthCard`, `NotFoundPage`, `UnauthorizedPage`, `ProtectedRoute`, `RoleGate`, `ErrorBoundary` |
| Toasts | use `sonner` (`toast.success(...)`); mount `<Toaster richColors />` once. It follows the theme through shadcn tokens. |

React Hook Form: wrap `MoneyInput`, `PhoneInput`, `PasswordInput` with `Controller`; native inputs and `Input` work with `register`.

Examples:

```jsx
<DataTable columns={cols} data={rows} sort={sort} onSortChange={setSort} selectable selected={sel} onSelectedChange={setSel}
  pagination={{ page, pageSize: 10, total, onPageChange: setPage }} loading={isLoading} />

<ReasonDialog open={open} title="Reverse this payment?" confirmLabel="Reverse" onClose={close} onConfirm={(reason) => reverse({ id, reason })} />

<FormField label="Amount received" htmlFor="amt" error={errors.amount?.message}>
  <MoneyInput id="amt" value={amount} onChange={setAmount} invalid={!!errors.amount} />
</FormField>
```

## 4b. Layout recipes

```jsx
<StatCard label="Outstanding dues" value={<Money value="42300.00" />} note="9 residents" tone="danger" />
<StatusBadge status="partially_paid" />          // colour is decided centrally
<MealTicket kind="Lunch" time="12:30 – 2:30 PM" items={['Rajma','Jeera rice']}
            attending={a} cutoffLabel="closes 11:30 AM" locked={isPastCutoff} onToggle={mark} />
<BillCard bill={bill} footer={<Button variant="ghost">Receipts</Button>} />
<PageHeader title="Residents" description="Manage rooms and accounts" actions={<Button>Add resident</Button>} />
<div className="mm-table"><Table>...</Table></div>   // wrap any shadcn Table
<EmptyState title="No complaints yet" action={<Button>New complaint</Button>} />
```

Routing (React Router):

```jsx
<Route element={<AppShell nav={adminNav} user={user} onLogout={logout} />}>   {/* admin */}
<Route element={<ResidentShell nav={residentNav} />}>                        {/* resident */}
```

Page skeleton: `<PageHeader/>` then `<div className="mm-grid-stats">` (stat cards), then `<div className="mm-grid-2">` (cards/tables).
Utility classes: `mm-card`, `mm-grid-stats`, `mm-grid-2`, `mm-stack`, `mm-num` (tabular figures), `mm-label`, `mm-divider`.

Layout rules: money arrives from the API as a **string** and is only formatted for display in `<Money>`; never add or compare amounts in the frontend.

## 5. Migrating the modules you already built

Do it in this order. Each step is safe to commit separately.

1. **Tokens first** (section 2). Run the app. shadcn pieces already look right.
2. **Find leftovers:** `bash scripts/find-hardcoded-colors.sh`
3. **Replace with tokens** using this map:

| Old | New |
|---|---|
| `bg-white`, `bg-gray-50` | `bg-card` / `bg-background` |
| `bg-gray-100`, `bg-slate-100` | `bg-muted` |
| `text-gray-500/600`, `text-slate-500` | `text-muted-foreground` |
| `text-gray-900`, `text-black` | `text-foreground` |
| `border-gray-200/300` | `border-border` |
| `bg-blue-600 text-white` (primary buttons) | use `<Button>` (or `bg-primary text-primary-foreground`) |
| `text-blue-600` links | `text-primary` |
| `bg-green-100 text-green-700` | `bg-success-soft text-success-ink` |
| `bg-yellow-100 text-yellow-800` | `bg-warning-soft text-warning-ink` |
| `bg-red-100 text-red-700`, `text-red-600` | `bg-danger-soft text-danger-ink` / `text-destructive` |
| `bg-blue-100 text-blue-700` (info) | `bg-info-soft text-info-ink` |
| `shadow`, `shadow-md` on cards | remove (cards use `--mm-shadow`) |
| `rounded` / `rounded-lg` on cards | `rounded-xl` (14px) or `.mm-card` |
| hand-written status badges | `<StatusBadge status={...} />` |
| hand-written stat tiles | `<StatCard />` |
| Recharts hex colours | `var(--chart-1)` ... `var(--chart-5)` |

4. **Swap layouts:** wrap existing routes in `AppShell` / `ResidentShell`; keep page components untouched.
5. **Card titles:** shadcn `CardTitle` automatically gets the serif font (via `data-slot`); on v3 add `className="font-serif"`.
6. **Check:** toggle dark mode on every migrated page, resize to 375px, tab through forms for visible focus.

## 6. Do / don't

- Do use the semantic tones (success/warning/danger/info) only for their meaning. Paid and overdue must never swap colours between modules.
- Do keep all colour decisions in `theme.css`. Changing the brand later means editing one file.
- Don't use pure white or pure black, gradients on surfaces, or heavy shadows.
- Don't hand-pick Tailwind palette colours (`blue-500`, `gray-200`) in new code.
