# DairyFlow Design System — Organic Bento

## 1. Visual Mood
Warm, organic, trustworthy. Cream paper canvas, deep forest green hero cards, small hits of butter-yellow and clay-red. Big rounded bento cards, generous spacing, large friendly numerals in Fraunces, and quiet UI text in Plus Jakarta Sans.

## 2. Colour Palette (`@theme` in `src/index.css`)

| Token | Hex | Usage |
| --- | --- | --- |
| `--color-canvas` | `#FAF8F3` | App background (`html`, `body`, viewport) |
| `--color-ink` | `#12261C` | Primary text |
| `--color-muted` | `#4A5E52` | Secondary text and micro labels (~6.5:1 on canvas) |
| `--color-forest` | `#14452F` | Hero cards, primary buttons, active nav pill |
| `--color-clover` | `#1F8A5B` | Success, confirm checks, secondary primary CTAs, active toggles |
| `--color-mint-text` | `#B9EBD1` | Supporting text on forest cards |
| `--color-sage` | `#E6EFD9` | Soft green chips, icon tiles, decorative Home circle |
| `--color-butter` | `#E9B44C` | Highlight chart bar, profile avatar, shift icon tile |
| `--color-butter-soft` | `#FBEFD2` | Shift reminder banner, evening shift tag, spent-today card |
| `--color-butter-ink` | `#6B4A00` | High-contrast text on butter-soft surfaces |
| `--color-clay` | `#B8442F` | Expenses, delete actions, sign out, net loss |
| `--color-clay-soft` | `#F6EBE7` | Clay icon tile, outflow track, error banner background |
| `--color-line` | `#E8E4D8` | 1px card borders and dividers |
| `--color-surface` | `#FFFFFF` | Cards, inputs, bottom sheets |

## 3. Typography
- **Display & Big Numerals:** `Fraunces` (opsz 9..144, weights 500 & 700), 24–44 px, tracking `-0.02em` to `-0.03em`.
- **UI Body & Labels:** `Plus Jakarta Sans` (weights 400–800), 12–16 px.
- **Micro Labels:** 11 px, weight 800, uppercase, tracking `0.08em–0.1em`.
- **Inputs:** 16 px bold (prevents iOS Safari auto-zoom on focus).
- **Currency & Numerals:** Always `₹` with Indian grouping (`Intl.NumberFormat('en-IN')`) and `tabular-nums`.

## 4. Shape, Spacing & Depth
- **Screen Gutter:** 24 px (`px-6`). Centered `max-w-md` mobile column on cream canvas, plus 2-column desktop layout for Global Reports (`md:max-w-4xl`).
- **Gaps:** 12 px between bento cards, 10 px in 3-up rows, 8 px in lists.
- **Radii:** 28 px hero cards, 24 px standard cards, 20–24 px list rows, 18–20 px inputs (`52px` tall), full pill buttons/chips/nav.
- **Elevation:** Almost flat; shadows reserved for floating nav, primary CTAs, and desktop card hover lift. No gradients, no glass blur, no emoji.

## 5. Motion & Accessibility
- **Libraries:** `motion/react` springs + `@formkit/auto-animate` lists + Indian-formatted `AnimatedNumber` count-up.
- **Reduced Motion:** All springs, count-ups, and CSS keyframes disable cleanly under `prefers-reduced-motion: reduce`.
- **Touch & Keyboard:** Minimum `44 × 44 px` touch targets, clover focus ring (`0 0 0 3px rgba(31,138,91,.18)`), `Esc` closes sheets, PWA safe-area top and bottom insets.
