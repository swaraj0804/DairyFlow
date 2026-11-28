# DairyFlow — "Organic Bento" Redesign Prompt

**Version 1 · 28 Nov 2026 · Direction chosen: A · Organic Bento**
Reference screens: 10 mobile templates (390 × 844) shown in this document. Attach the same PNGs when you paste the prompt into your coding agent.

> **How to use this document.** Paste everything from **"1. Role and goal"** down to **"10. Acceptance checklist"** into Claude Code, Cursor or any coding agent that has your repository open, and attach the 10 screenshots. Work one page at a time (section 8) and review each result before moving on. The numbers in the templates (126.5 L, ₹7,842.50, customer names) are sample data only. The real app must keep reading live data from `AppContext` and IndexedDB.

---

## 1. Role and goal

You are a senior front-end engineer and product designer. Re-skin and re-layout the existing **DairyFlow** React app so that every screen matches the attached "Organic Bento" templates, and add the motion described in section 5. **Do not change business logic, data models, sync, auth or exports.** This is a visual and interaction upgrade only.

Success means:

1. Every screen visually matches its template (layout, spacing, radii, colour, type) at 390 px wide, and degrades gracefully up to tablet / desktop width.
2. Motion feels calm and physical (springs, soft rises), never decorative noise, and respects `prefers-reduced-motion`.
3. All existing features still work, including offline entry, outbox sync, receipt scan, PDF and Excel export, notifications and demo login.
4. Contrast meets WCAG AA and every touch target is at least 44 × 44 px.

---

## 2. Project context (read before coding)

| Item | Value |
| --- | --- |
| Stack | React 19, Vite 6, TypeScript 5.8, Tailwind CSS v4 (`@tailwindcss/vite`, tokens live in `src/index.css` under `@theme`) |
| Animation already installed | `motion` (import from `motion/react`) |
| Icons already installed | `lucide-react` |
| Data layer | `src/context/AppContext.tsx` (`user`, `customers`, `dailyFinance`, `milkInward`, `expenses`, sync state, notification settings), Dexie in `src/db/indexedDb.ts`, Express + Drizzle + Neon behind `/api` |
| Routing | No router. `App.tsx` holds `currentRoute` state: `home`, `finance`, `inward`, `expenses`, `reports`, `monthlyFinanceReport`, `settings`. Auth screen shows when `user` is null. |
| Navigation | Floating `BottomNav` (Home, Reports, Settings) only on those three routes. All other routes use a back button. |
| Exports | `src/lib/exportUtils.tsx` using `jspdf`, `jspdf-autotable`, `xlsx` |
| PWA | `vite-plugin-pwa`, offline-first, installable |
| Views to restyle | `HomeView`, `AuthView`, `DailyFinanceView`, `MilkInwardView`, `FarmExpensesView`, `ReportsView`, `MonthlyFinanceReportView`, `SettingsView`; components `OfflineSyncBadge`, `ShiftReminderBanner`, `PWAInstallButton`, `Toast`, `DateRangeSelector`, `ScrollAreaWithGradients` |
| Existing page transition (keep as base) | `AnimatePresence mode="wait"` with 0.22 s ease `[0.22, 1, 0.36, 1]`, opacity + 8 px rise |

---

## 3. Hard constraints

1. Keep all props, context calls, IndexedDB writes, outbox logic and API calls exactly as they are. Only JSX structure, class names and animation props may change.
2. Keep the route names and the `onNavigate` / `onBack` contracts.
3. Mobile-first at 390 px. At `md` and above, centre the app in a `max-w-md` column on a soft background (or a two-column layout for Reports), never stretch cards to full desktop width.
4. Use real `<button>`, `<a>`, `<label>` + `<input>`. Icon-only buttons need `aria-label`. Toggles use `role="switch"` and `aria-checked`.
5. Support the PWA safe area: top padding `max(env(safe-area-inset-top), 1.25rem)`, bottom padding `env(safe-area-inset-bottom)` on the nav and sticky action bars. (The templates use 52–56 px top space to represent this.)
6. Respect `prefers-reduced-motion`: wrap motion variants in a `useReducedMotion()` check and disable CSS keyframes inside `@media (prefers-reduced-motion: reduce)`.
7. Do not add a runtime dependency without saying why. Lazy-load anything over roughly 30 kB gzipped (charts, GSAP).
8. Currency is ₹ everywhere. The current code still shows `$` in some labels ("Rate ($)", "Price ($)", "Amount ($)") and a `$` placeholder; replace all of them with ₹ and format numbers with `toLocaleString('en-IN')`.

---

## 4. Design language

### 4.1 Mood

Warm, organic, trustworthy. Cream paper, deep forest green, small hits of butter-yellow and clay-red. Big rounded "bento" cards, generous spacing, large friendly numerals in a serif, quiet UI text in a geometric sans.

### 4.2 Colour tokens

Add these to `@theme` in `src/index.css` (keep the existing `brand-*` scale, these are the values the templates actually use):

| Token | Hex | Use |
| --- | --- | --- |
| `--color-canvas` | `#FAF8F3` | App background |
| `--color-ink` | `#12261C` | Primary text |
| `--color-muted` | `#4A5E52` | Secondary text, labels (contrast about 6.5:1 on canvas) |
| `--color-forest` | `#14452F` | Hero cards, primary buttons, active nav pill |
| `--color-clover` | `#1F8A5B` | Success, confirm, secondary primary button, toggles on |
| `--color-mint-text` | `#B9EBD1` | Text on forest cards |
| `--color-sage` | `#E6EFD9` | Soft green chips, icon tiles, decorative circle |
| `--color-butter` | `#E9B44C` | Highlight bar, avatar, shift icon |
| `--color-butter-soft` | `#FBEFD2` | Reminder banner, evening tag, spent-today card |
| `--color-butter-ink` | `#6B4A00` | Text on butter-soft |
| `--color-clay` | `#B8442F` | Expenses, delete, sign out |
| `--color-clay-soft` | `#F6EBE7` | Clay icon tile, outflow track |
| `--color-line` | `#E8E4D8` | Card borders, dividers |
| `--color-surface` | `#FFFFFF` | Cards |

Rules: green means money in, confirmed or on. Clay means money out or destructive. Butter means attention or time. Never use colour alone to carry meaning; pair with an icon or label.

### 4.3 Typography

| Role | Font | Size / weight | Notes |
| --- | --- | --- | --- |
| Display and big numbers | **Fraunces** (variable, opsz 9–144) | 24–44 px, 700, tracking −0.02 to −0.03 em | Page titles, KPI values, totals. Fallback `Georgia, serif`. Replaces Playfair Display. |
| UI text | **Plus Jakarta Sans** | 12–16 px, 500–800 | Already used. Keep. |
| Micro label | Plus Jakarta Sans | 11 px, 800, uppercase, tracking 0.08–0.1 em | Card eyebrows, field labels |
| Input value | Plus Jakarta Sans | 16 px, 700 | 16 px stops iOS zoom on focus |

Load Fraunces next to the existing font import in `index.css` (`family=Fraunces:opsz,wght@9..144,500;9..144,700`). Use tabular numerals (`font-variant-numeric: tabular-nums`) for money and litres.

### 4.4 Shape, depth and spacing

| Element | Value |
| --- | --- |
| Screen gutter | 24 px |
| Gap between cards | 12 px (10 px in 3-up rows, 8 px in lists) |
| Hero / big card radius | 28 px |
| Standard card radius | 24 px |
| List row radius | 20–24 px |
| Input radius | 18–20 px (52–56 px tall) |
| Pill buttons, chips | fully rounded, 40–58 px tall |
| Border | 1 px `--color-line` on white cards |
| Elevation | Almost flat. Only floating items get a shadow: nav `0 18px 36px -14px rgba(18,38,28,.3)`, primary CTA `0 16px 30px -12px rgba(20,69,47,.55)`, hover lift `0 18px 32px -14px rgba(18,38,28,.28)` |
| Decoration | One large sage circle top-right on Home (`#E6EFD9`, 300 px, partially off-screen). Two darker green circles on Auth. No gradients, no glass blur, no emoji. |

### 4.5 Layout patterns

- **Bento grid (Home):** 2 columns. Tall forest "Today's milk" card spans two rows on the left; Income and Expenses stack on the right; Customers and Avg. fat sit below as short horizontal cards.
- **Detail pages:** circular 44 px back button + eyebrow + serif title in one row; optional action chip at the far right.
- **Forms:** label above field, uppercase micro-label, 52 px inputs, primary action pinned to the bottom (24 px from the edge, safe-area aware).
- **Lists:** white rounded rows, 56–68 px tall, one primary line and one muted line, amount right-aligned.
- **Segmented controls and chips:** active = forest fill with white text, inactive = white with line border.
- **Nav:** floating pill, 68 px tall, 24 px from sides, 20 px from bottom. Active tab = filled forest pill with icon + label.

### 4.6 Iconography

Lucide, stroke 2.2–2.5, 16–22 px. Home `Home`, Reports `LineChart`, Settings `SlidersHorizontal`, milk `Droplet`, expenses `Receipt`, customers `Users`, back `ChevronLeft`, shift `Clock`, scan `ScanLine`, export `Download`, delete `Trash2`, lock `Lock`, sign out `LogOut`. The rupee uses the text glyph "₹" in Fraunces.

---

## 5. Motion specification

### 5.1 Principles

1. **Calm and physical.** Things rise, settle and spring; they never bounce wildly or loop for attention (only the shift-reminder clock icon and the Auth droplet idle-float, very gently).
2. **Meaningful.** Motion explains state: a total counting up, a bar filling, a check popping in, a toggle knob sliding.
3. **Fast.** Entrances 0.45–0.8 s, micro-interactions 0.2–0.3 s, nothing blocks input.
4. **Optional.** Everything is cosmetic and disabled for reduced motion.

### 5.2 Shared presets (create `src/lib/motion.ts`)

```ts
export const ease = [0.22, 1, 0.36, 1] as const;
export const springSoft = { type: 'spring', stiffness: 350, damping: 28 } as const;
export const springSnappy = { type: 'spring', stiffness: 450, damping: 32 } as const;

export const rise = (delay = 0) => ({
  initial: { opacity: 0, y: 16, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  transition: { duration: 0.7, ease, delay },
});

export const stagger = { animate: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } } };
export const lift = { whileHover: { y: -4 }, whileTap: { scale: 0.97 }, transition: springSoft };
```

### 5.3 Where motion appears

| Moment | Behaviour |
| --- | --- |
| Route change | Keep the existing `AnimatePresence mode="wait"` cross-fade with 8 px rise (0.22 s). |
| Page load | Cards enter with `rise()` staggered 0.06–0.08 s each, top to bottom, total under 0.8 s. |
| Bottom nav | Slides up with a spring on first show; active pill uses shared `layoutId="activeTabPill"` with `springSnappy`. |
| KPI numbers | Count up from 0 over 0.9 s when first visible (react-bits `CountUp` or a small `useMotionValue` + `animate` hook). Format with `Intl.NumberFormat('en-IN')`. |
| Home bars | 7 bars `scaleY` 0 → 1 from the bottom, 60 ms apart, last bar in butter. |
| Cards on hover / press | `lift` preset on desktop pointer; press scale 0.97 on touch. |
| Attendance row confirm | Check circle pops (scale 0.6 → 1.15 → 1) and the row total number flashes clover for 400 ms. |
| Stepper +/− | Value cross-fades with 4 px vertical slide in the direction of change. |
| Lists (customers, inward logs, expenses) | `@formkit/auto-animate` on the list container so add, remove and reorder animate automatically. |
| Delete | Row collapses (height to 0 + fade) after the confirm sheet closes. |
| Receipt scan | Dashed scan button shows a green scan line sweeping top to bottom while `SCANNING…`. |
| Report bars and category split | Width `scaleX` 0 → 1 from the left, 90 ms stagger. |
| Toggle (Settings) | Knob springs across the track; track colour cross-fades. |
| Auth | Sheet slides up 60 px with fade (0.8 s); droplet floats ±5 px over 3 s with a soft ripple ring; fields rise in sequence. |
| Modals and sheets | Existing spring `{ damping: 28, stiffness: 350 }`, scale 0.95 → 1 plus 12 px rise. Convert big modals to bottom sheets on mobile. |
| Toasts | Slide down from the top, auto-dismiss 3 s, swipe to dismiss. |

### 5.4 Smooth scrolling

Optional: add **Lenis** only for long scroll views on desktop (Reports, Monthly sheet). Skip it on touch, because native momentum scrolling is already good and `ScrollAreaWithGradients` relies on native scroll.

---

## 6. Library plan

You were given a long list of repositories. This table says what to take from each and what to skip, so the bundle stays small and the app stays fast offline. I could not clone or check these repositories from my sandbox, so confirm package names and APIs against each README before installing.

| Library | Decision | How to use it |
| --- | --- | --- |
| **motion** | Core, already installed | All entrances, springs, `layoutId` nav pill, `AnimatePresence` |
| **shadcn/ui** | Core (copy-in components) | Initialise with `npx shadcn@latest init` for Tailwind v4. Add `button`, `input`, `label`, `switch`, `tabs` (segmented control), `sheet` / `drawer` (bottom sheets), `select`, `calendar` + `popover` (date pickers), `sonner` or keep `Toast`. Restyle with the tokens in 4.2. |
| **tweakcn** | Tooling | Use the visual editor to paste the section 4.2 palette and export the CSS variables for shadcn (`--background`, `--primary`, `--card`, `--radius`…). Set `--radius` to `1.5rem`. |
| **palette-crafter** | Tooling | Optional. Generate tints for dark mode later from `--color-forest` and `--color-clover`. |
| **React Bits** | Selective copy-paste | `CountUp` for KPI numbers, `SplitText` or `BlurText` for the Home greeting (once), `SpotlightCard` hover on Home tiles (desktop only). Skip heavy WebGL backgrounds. |
| **auto-animate** | Core | `useAutoAnimate()` on the three list containers and the customer table. About 2 kB. |
| **GSAP** | Optional, lazy | Only if you want a timeline-based Home intro or ScrollTrigger on Reports. Otherwise motion already covers it. If used, `import()` it inside the view. |
| **Lenis** | Optional | Desktop only, Reports and Monthly sheet (see 5.4). |
| **Tremor** | Reference | Use its KPI card and bar-list patterns as inspiration. Prefer its copy-in "Raw" components, not the full package, so Tailwind v4 stays happy. |
| **ECharts** | Optional, lazy | Only for a future richer Reports page (daily milk line, category donut). The current templates use CSS bars and need no chart library. |
| **spectrum-ui, reui, shadcn-ui-blocks** | Reference | Look here for sign-in forms, settings lists and stat blocks if you want alternatives to the templates. Do not install wholesale. |
| **MapLibre GL, deck.gl** | Skip for now | The templates have no map. Revisit only if you later add delivery routes. |

Install only what you use. A sensible first batch: `shadcn` (via CLI), `@formkit/auto-animate`, and copy the react-bits `CountUp` component.

---

## 7. Shared components to build (put in `src/components/ui/` or `src/components/bento/`)

| Component | Spec |
| --- | --- |
| `PageShell` | Canvas background, safe-area padding, `max-w-md mx-auto`, scroll container (reuse `ScrollAreaWithGradients`). |
| `PageHeader` | Back button (44 px circle), eyebrow, serif title, optional trailing action. |
| `BentoCard` | `variant`: `forest`, `white`, `butter`, `sage`. Radius 24 or 28. Applies `lift` and `rise`. |
| `StatCard` | Icon tile + micro label + value (serif or sans) + optional delta line. |
| `BottomNav` | Floating pill, 3 tabs, shared-layout active pill, `aria-current="page"`. |
| `Chip` / `SegmentedControl` | Pressed state = forest fill. Built on shadcn `Tabs` or `ToggleGroup`. |
| `Stepper` | − / value / + in a cream rail; 32 px buttons inside a 44 px touch area; long-press repeats. |
| `Field` | Label + input + error text, 52 px height, clover focus ring `0 0 0 3px rgba(31,138,91,.18)`. |
| `ListRow` | Leading tile or dot, title, subtitle, trailing value and optional trailing action. |
| `Switch` | 52 × 30 track, 24 px knob, `role="switch"`. |
| `StickyActionBar` | Bottom pinned primary button(s), safe-area aware, blurs nothing, uses shadow only. |
| `ConfirmSheet` | Destructive confirm as bottom sheet (replaces the "Are you sure?" modals). |
| `AnimatedNumber` | Count-up wrapper with Indian number formatting and reduced-motion fallback. |
| `EmptyState`, `Skeleton` | Cream placeholder cards with a soft shimmer; empty states have a sage icon tile and one clear action. |

---

## 8. Page-by-page specification

Each page lists: the file, what the template shows from top to bottom, the data to bind, interactions, motion and states. Match the screenshot first, then apply the notes.

### 8.1 Home — `src/views/HomeView.tsx`  (route `home`)

<img src="shots/Main.png" width="260" alt="Home template">

**Layout, top to bottom**

1. Decorative sage circle (absolute, top-right, behind content).
2. Greeting row: eyebrow "GOOD EVENING / MORNING / AFTERNOON / NIGHT" (keep `getGreeting()`), first name in Fraunces 32 px, farm name below. Right side: `OfflineSyncBadge` restyled as a white pill with a green dot and "Synced" (amber dot and "Offline" or "N pending" when needed). Keep `PWAInstallButton` as a small pill under it only when installable.
3. Bento grid (2 columns, 12 px gap):
   - Tall forest card "Today's milk": droplet icon, label, big Fraunces litres, "+x.x% vs yesterday" in mint, 7-bar mini chart (last 7 days, last bar butter).
   - White card "Income": `₹` glyph, `revenueToday`.
   - White card "Expenses": receipt icon in clay, `todayExpenses` in clay.
   - Short white cards: Customers (`customers.length`) and Avg. fat (`avgFat`%), each with a 40 px icon tile (sage and butter-soft).
4. `ShiftReminderBanner`: butter-soft rounded banner, butter icon tile with the clock gently floating, "Evening shift at 6:00 PM / Tap to log inward milk", chevron. Taps call `onSelectShift`. Keep its existing logic and settings link.
5. Quick actions: three tiles in a row: Daily finance (forest), Milk inward (clover), Expenses (white). Each 92 px tall, icon top-left, label bottom-left.
6. Floating `BottomNav` (Home active).

**Data:** keep the existing `useMemo` totals. Compute the yesterday delta and the last 7 days of litres from `dailyFinance` + `milkInward` the same way `totalMilkToday` is computed. Hide the delta when yesterday is 0.

**Motion:** staggered `rise`, `AnimatedNumber` on litres / income / expenses, bars scale in, tile `lift`, clock float.

**States:** loading = skeleton cards; offline = badge turns amber; no data today = numbers show 0 and the bars show a flat muted baseline.

### 8.2 Daily Finance — `src/views/DailyFinanceView.tsx`  (route `finance`)

<img src="shots/DailyFinance.png" width="260" alt="Daily finance template">

**Layout**

1. `PageHeader`: eyebrow "DAILY FINANCE", title "Milk intake attendance".
2. Date switcher card: previous, "Today · Fri, 27 Nov 2026", next (next disabled on today). Tapping the centre opens a calendar popover.
3. Forest summary card: total litres delivered (serif), total value, "N of M confirmed" in butter.
4. Customer list. One white card per customer: initials tile (sage or butter-soft alternating by milk type), name, "Cow · ₹330" muted line, `Stepper` for litres, confirm circle (clover check when `confirmed`, empty ring otherwise).
5. Sticky bar: "Add customer" (forest) and "Reports" (white) which calls `onNavigateToReports`.

**Replace the old table** (Customer Name / Amount / Price / Total / Actions) with these cards. Tapping a customer's name opens a bottom sheet to edit or delete (First name, Last name, Address, Phone, Milk type, Litres, Price in ₹, Delivery time) and a `ConfirmSheet` for delete ("This will also remove their daily finance records").

**Data and logic:** unchanged. The stepper writes to `updateDailyFinance`. Total per row = `amount × customer.price`. Confirm toggles `confirmed`.

**Motion:** list wrapped in `useAutoAnimate`; check pops; row total flashes clover on change; summary numbers use `AnimatedNumber`.

**States:** empty customers = `EmptyState` with an "Add your first customer" button; many customers = the list scrolls under the sticky bar with a bottom fade.

### 8.3 Milk Inward (entry) — `src/views/MilkInwardView.tsx`  (route `inward`)

<img src="shots/MilkInward.png" width="260" alt="Milk inward template">

**Layout**

1. `PageHeader`: title "Milk inward", subtitle "Record daily milk collection", trailing **History** chip (switches to the report state of this view, template 8.4).
2. Recording date field.
3. Segmented control: Morning / Evening (default from current time).
4. Dashed scan card "Scan receipt · auto-fill" (keep the existing scan logic and `SCANNING…` state; show the sweeping scan line while scanning).
5. Field grid, 2 columns: Milk (litres), Rate per litre (₹), Temp (°C), Fat (%), SNF, and a forest "Total amount" tile that live-computes the total with the existing formula.
6. Butter-soft note: "Offline caching active — entries sync when you're back online" (visible only while offline or when the outbox has items).
7. Sticky green button "Save evening entry" (label follows the shift).

**Behaviour:** numeric inputs use `inputMode="decimal"`. Validation errors appear under the field in clay, 12 px. After save: success toast, fields reset except date and shift, total tile pulses once.

### 8.4 Milk Inward Report — same file, history state

<img src="shots/MilkInwardReport.png" width="260" alt="Milk inward report template">

1. `PageHeader`: eyebrow "MILK INWARD REPORT", title "Historical logs", export icon button (existing PDF/Excel export).
2. Forest summary card: Total amount and Litres for the filtered range.
3. Filter chips: All, Morning, Evening, and a date-range chip that opens the existing `DateRangeSelector` restyled as a bottom sheet.
4. Log cards: date, shift tag (sage = Morning, butter-soft = Evening), amount in serif forest, delete icon; below a 5-column strip Litres, Temp, Fat, SNF, Rate.
5. Delete uses `ConfirmSheet`; the card collapses on confirm.

**States:** empty = "No records found" `EmptyState` with a button back to entry.

### 8.5 Farm Expenses (entry) — `src/views/FarmExpensesView.tsx`  (route `expenses`)

<img src="shots/FarmExpenses.png" width="260" alt="Farm expenses template">

1. `PageHeader`: "Farm expenses", "Record daily farm costs", History chip.
2. Butter-soft "Spent today" card with the day's total and a butter icon tile.
3. Fields: Expense date, Expense name / reason, then quick-pick chips (Cattle feed, Medicine, Labour, Diesel, Repairs) that fill the name field, then Price amount (₹). The chips are a UI shortcut only; do not add a category column unless you also update the schema.
4. "Added today" mini list (clay dot, name, amount).
5. Sticky forest button "Add expense".

### 8.6 Farm Expenses Report — same file, history state

<img src="shots/FarmExpensesReport.png" width="260" alt="Farm expenses report template">

1. `PageHeader`: eyebrow "FARM EXPENSES REPORT", title "<Month> costs", export button.
2. Forest summary: total spent, entry count, average per entry, then a stacked category bar and legend. Derive categories by matching entry names to the quick-pick list; everything else groups as "Other". Hide the bar if there are no entries.
3. "Recent entries" rows with name, date, clay amount, 44 px delete button.

**States:** empty = "No expenses recorded".

### 8.7 Reports — `src/views/ReportsView.tsx`  (route `reports`)

<img src="shots/Reports.png" width="260" alt="Reports template">

1. Header: eyebrow "GLOBAL REPORT", serif title "Monthly overview", month picker chip on the right.
2. Forest card "Net profit" (turns clay-tinted with a "Net loss" label when negative) with the % change vs the previous month in butter.
3. White "Balance sheet" card: Total inflow (Dairy and customers) in clover and Total outflow (Farm expenses) in clay, each with an animated bar scaled against the larger value.
4. "Analytics summary" three tiles: Avg. daily milk yield, Avg. fat content, Active customers.
5. Export PDF and Export Excel buttons (existing `exportUtils`).
6. `BottomNav` (Reports active).

**Data:** unchanged calculations. Add the previous-month comparison only if cheap to compute from the same arrays.

### 8.8 Monthly Data Sheet — `src/views/MonthlyFinanceReportView.tsx`  (route `monthlyFinanceReport`)

<img src="shots/MonthlySheet.png" width="260" alt="Monthly data sheet template">

1. `PageHeader`: eyebrow "MILK INTAKE", title "Monthly data sheet", month chip.
2. Two summary cards: Total milk (forest) and Total value (sage).
3. "Customer breakdown" table card: sticky header row (Customer, Litres, Price, Total) and rows sorted by total descending. In the real app show all customers (virtualise or scroll inside the card); the template shows the top 5 only.
4. Optional share-of-top-5 bar.
5. Export PDF and Excel buttons.

**Responsive:** at 390 px the four columns fit as shown. If a currency value is wider than its column, allow `overflow-x: auto` on the card, never wrap digits.

### 8.9 Settings — `src/views/SettingsView.tsx`  (route `settings`)

<img src="shots/Settings.png" width="260" alt="Settings template">

1. Serif title "Settings".
2. Forest profile card: initial tile (butter), name, farm name, "Edit profile" outline button that opens a bottom sheet with Full name, Farm name, Email, Phone and **Save profile**.
3. White "Shift collection reminders" card: Morning and Evening rows, each with time and a `Switch`; tapping the time opens the time picker with the existing quick presets; "Send test reminder now" button. Keep Smart Shift Suppression and Audio Chime as two more switch rows inside an expandable "More" area.
4. Grouped list card with rows: **Offline and sync status** (opens a sheet showing IndexedDB tables: Milk Inward Logs, Customer Records, Farm Expenses, Pending Outbox Queue), **Export farm data** (Excel / PDF), **Privacy and security** (Change password sheet: current, new, confirm), **Sign out** in clay.
5. `BottomNav` (Settings active).

Sections that are open by default in the old file become sheets or expandable rows so the screen stays short and scannable.

### 8.10 Sign in / Register — `src/views/AuthView.tsx`  (shown when `user` is null)

<img src="shots/Auth.png" width="260" alt="Auth template">

1. Forest top area with two darker green circles. Butter rounded-square logo tile with a droplet (floating, with a soft ripple), "DairyFlow" in Fraunces 40 px, tagline "Smart farm management" in mint.
2. White sheet with 36 px top radius slides up. Segmented control Sign in / Register.
3. Register fields: Your name and Farm name side by side, Phone, Email, Password, then a clover "Create account" button. Sign in shows Email and Password only and a "Sign in" button.
4. Dashed sage button "Explore demo farm · instant access" (existing `signInWithDemo`).
5. Server errors (for example the 500 about `DATABASE_URL`) show in a clay-soft banner above the tabs with a retry action.

---

## 9. Implementation order

1. **Foundation:** tokens and fonts in `index.css`, `src/lib/motion.ts`, shadcn init, `PageShell`, `PageHeader`, `BentoCard`, `BottomNav`, `AnimatedNumber`.
2. **Home** (sets the visual bar). Review before continuing.
3. **Daily Finance**, then **Milk Inward** (entry + report), then **Farm Expenses** (entry + report).
4. **Reports** and **Monthly Data Sheet**.
5. **Settings** and **Auth**.
6. **Polish:** empty and loading states, toasts, reduced motion, safe areas, desktop centring, bundle check.

After each page, run `npm run lint` (`tsc --noEmit`) and open the page at 390 px and 768 px.

---

## 10. Acceptance checklist

- [ ] Each screen matches its template at 390 px (spacing, radii, colours, fonts) and stays tidy at 768 px and 1280 px.
- [ ] No `$` currency symbols remain; all money uses ₹ and Indian grouping.
- [ ] Contrast: body text 4.5:1 or better, labels 11 px on white and cream pass, no grey-on-green below 4.5:1.
- [ ] All tap targets are 44 × 44 px or larger (steppers and delete buttons included).
- [ ] Keyboard: every control reachable, visible focus ring, `Esc` closes sheets.
- [ ] Reduced motion: no keyframes, no springs, only instant state changes.
- [ ] Offline: create an inward entry and an expense with the network off; both appear instantly and sync later; the badge reflects the state.
- [ ] Exports still produce valid PDF and Excel files.
- [ ] Demo login, register, sign in and sign out all work.
- [ ] No new dependency over 30 kB gzipped loads on the first screen; GSAP and ECharts, if added, are lazy.
- [ ] `npm run lint` and `npm run build` pass.

---

## 11. Notes on the existing code worth fixing while you are there

- `index.css` sets `body` background to `brand-800`, which flashes dark green behind the cream app on overscroll. Set it to `--color-canvas`.
- `design.md` says Playfair Display and a different cream (`#FAF8F5`). Update `design.md` to match this document so the project's own docs stay true.
- Several labels use `$` (see constraint 8).
- Customer table uses a fixed five-column layout that is cramped on phones; the card list in 8.2 replaces it.
- In your 23 Nov screenshots the production site returned **HTTP 500 on `/api/auth/signup`, `/api/auth/demo` and `/api/auth/logout`**, and the error banner said to check `DATABASE_URL`. That is an environment configuration issue on Vercel, not a design issue, but it will block testing the new Auth screen until the variable is set.
