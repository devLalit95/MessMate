# Prompts for your coding agent

Put this whole kit in `frontend/design/` (or any folder the agent can read) before starting.
Run one phase at a time. After each phase the agent must report and wait for your approval.

Shared rules (paste at the top of every phase):

```
Context: MessMate (MERN). Frontend uses React + Vite + Tailwind + shadcn/ui + TanStack Query + React Hook Form + Zod.
Visual source of truth: design/components-preview.html (open it in a browser and match it).
Implementation source: the kit in design/ (README.md explains every file). Copy kit files; do not redesign or invent new styles.
Do NOT change backend code, API calls, query keys, validation schemas, stores or permissions.
Never hardcode colors; use theme tokens / mm-* classes. Money is a string from the API; no float math in the UI.
Work on branch feat/messmate-ui, small commits, one module per commit. Test light + dark mode and 375px width.
When done: report files created, files modified, pages migrated, pages skipped, problems. Then wait.
```

## Phase A: theme and shell
```
1. Inspect the repo and tell me: Tailwind version, shadcn setup, router, existing modules/pages, existing shared components.
2. Install fonts + lucide-react + date-fns, copy src/styles, hooks, layouts, components into frontend/src (merge; delete nothing).
3. Replace the old color variable blocks in index.css with theme.css (v4) or theme.v3.css (v3); import components.css and components.extra.css.
4. Add the index.html dark-mode snippet.
5. Put admin routes under AppShell and resident routes under ResidentShell. Build the nav arrays from the routes that already exist.
6. Run scripts/find-hardcoded-colors.sh and fix every hit using the README mapping table.
```

## Phase B: shared components in existing modules
```
Replace ad-hoc UI with kit components, module by module (Auth, Residents, Meals, Attendance, Leave, Payments, Expenses...):
- tables -> DataTable (+ Pagination, FilterBar, SearchInput, FilterChips)
- status chips -> StatusBadge; stat tiles -> StatCard; money text -> Money
- confirm()/alert() -> ConfirmDialog / ReasonDialog; create/edit dialogs -> FormSheet or Modal
- form fields -> FormField + MoneyInput/PhoneInput/PasswordInput/DateRangeFilter/FileDropzone
- loading -> TableSkeleton/CardSkeleton; errors -> ErrorState; empty -> EmptyState
Keep each module's data hooks and submit handlers exactly as they are.
```

## Phase C: module-specific screens
```
Use the domain components where the module has the matching screen:
Meals/Attendance: WeeklyMenuGrid, MenuEditor, MealTicket, AttendanceToggle, AttendanceCalendar, CutoffCountdown, ExpectedMealsCard, GuestMealCounter
Payments/Expenses: BillCard, PaymentMethodSelect, PaymentHistoryList, DueBanner, PaymentAllocationTable, BillGenerationStepper, ExpenseCard, ExpensePaymentList
Leave/Complaints/Voting/Notifications: LeaveRequestCard, LeaveRangeCalendar, ComplaintCard, Timeline, PollCard, StarRating, FeedbackForm, AnnouncementCard, NotificationList
Dashboard/Reports: StatCard, GroupedBarChart, LineTrendChart, DonutChart, ChartCard, ReportFilterPanel, ExportButtons
Charges, payments received, expenses incurred, expenses paid, resident dues and supplier payables must stay separate numbers; never show a billing surplus as cash.
```

## Phase D: polish and QA
```
Check every page: dark mode, 375px, keyboard focus visible, Esc closes dialogs, no horizontal page scroll, no console errors.
Search for leftovers: window.confirm, window.alert, bg-white, text-gray-*, hard-coded hex colors, duplicate badge/card components that the kit already provides, and remove them.
Report remaining differences from design/components-preview.html.
```
