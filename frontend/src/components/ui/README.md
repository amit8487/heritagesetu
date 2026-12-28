# HeritageSetu UI Components & Design System

Shared design tokens and accessible, reusable React UI primitives for both Amit (`auth`, `consumer`, `guide`) and Sahil (`seller`, `admin`, `provenance`).

## 1. Design Tokens (`src/styles/tokens.css`)

All CSS custom properties are defined on `:root` and loaded once in `src/main.jsx`. Avoid hardcoding hex values in feature stylesheets; consume tokens instead.

- **Palette**:
  - `--hs-color-ivory` (`#F8F3E8`) — canvas background
  - `--hs-color-surface` (`#FFFDF8`) & `--hs-color-surface-alt` (`#F2ECE0`) — elevated card & input surfaces
  - `--hs-color-terracotta` (`#7D3528`) / `--hs-color-terracotta-hover` (`#662A1F`) — primary brand & CTA accent
  - `--hs-color-forest` (`#234638`) / `--hs-color-forest-hover` (`#1B372C`) — secondary craft accent
  - `--hs-color-gold` (`#BB9655`) — hairline/border/ornamental accents (use `--hs-color-gold-ink` `#5B4115` on `--hs-color-gold-soft` `#F6EEDC` for WCAG AA+ text contrast)
  - `--hs-color-charcoal` (`#29231F`) & `--hs-color-muted` (`#5C534A`) — body & secondary copy
- **Semantic status tokens**: `--hs-status-{approved,reviewed,pending,rejected,info}-{bg,border,ink}`
- **Typography**: `--hs-font-serif`, `--hs-font-sans`, `--hs-font-mono`, `--hs-text-xs`..`--hs-text-3xl`, `--hs-leading-{tight,normal,relaxed}`
- **Spacing scale**: `--hs-space-1` (`0.25rem`) through `--hs-space-12` (`3rem`)
- **Shape & elevation**: `--hs-radius-{sm,md,lg,pill}`, `--hs-border-color`, `--hs-border-strong`, `--hs-border-hairline`, `--hs-shadow-{sm,md}`, `--hs-focus-ring`
- **Motion & layout**: `--hs-transition-{fast,base}`, `--hs-ease-standard`, `--hs-container-{narrow,max}`, `--hs-gutter`

Use `<div className="hs-ornament-rule" aria-hidden="true">❖</div>` or similar subtle separator when dividing heritage sections.

## 2. Import Components

```jsx
import {
  Button,
  TextField,
  Card,
  CardHeader,
  CardBody,
  CardFooter,
  StatusBadge,
  SellerStatusBadge,
  ProductEvidenceBadge,
  LoadingIndicator,
  EmptyState,
  ErrorState,
} from '../../components/ui'
```

## 3. Component API & Usage

### `Button`
- **Props**: `variant` (`'primary' | 'secondary' | 'outline'`), `size` (`'sm' | 'md' | 'lg'`), `loading` (boolean), `loadingText` (optional string), `disabled` (boolean), `fullWidth` (boolean), `type` (`'button' | 'submit' | 'reset'`, defaults to `'button'`).
- **Behavior**: Sets `aria-busy="true"` and disables interaction when `loading` is true.

```jsx
<Button variant="primary" loading={isSubmitting} loadingText="Placing order…">
  Place Order
</Button>
<Button variant="secondary" size="sm">Approve Seller</Button>
<Button variant="outline">View Provenance</Button>
```

### `TextField`
- **Props**: `label` (required), `id` (auto-generated via `useId()` if omitted), `type`, `multiline` (boolean renders `<textarea>`), `rows`, `hint`, `error` (renders `role="alert"` and `aria-invalid="true"`), `required`, `disabled`, `readOnly`, `hideLabel`.

```jsx
<TextField
  label="Workshop District"
  name="district"
  value={district}
  onChange={(e) => setDistrict(e.target.value)}
  hint="For example: Varanasi or Bhadohi"
  error={errors.district}
  required
/>
```

### `Card`, `CardHeader`, `CardBody`, `CardFooter`
- **Props (`Card`)**: `as` (`'section' | 'article' | 'div' | 'aside'`), `accent` (`'none' | 'gold' | 'terracotta' | 'forest'`), `padding` (`'none' | 'sm' | 'md' | 'lg'`), `elevated` (boolean), `interactive` (boolean).
- **Props (`CardHeader`)**: `title`, `subtitle`, `action`, `headingAs` (defaults to `'h2'`), `headingId`. Or pass custom `children`.

```jsx
<Card as="article" accent="gold" interactive>
  <CardHeader
    title="Banarasi Silk Brocade"
    subtitle="Varanasi ODOP Cluster"
    action={<ProductEvidenceBadge status="pending" />}
  />
  <CardBody>
    <p>Description goes here.</p>
  </CardBody>
  <CardFooter>
    <span>Footer metadata</span>
    <Button variant="outline" size="sm">Inspect</Button>
  </CardFooter>
</Card>
```

### `StatusBadge`, `SellerStatusBadge`, `ProductEvidenceBadge`
Seller verification and product evidence are strictly separate domain concepts. Seller approval never certifies individual product authenticity, and product evidence must never imply government certification.

- `SellerStatusBadge`: accepts `status` = `'approved' | 'pending' | 'rejected'` (renders `"Seller: Approved"`, `"Seller: Pending Review"`, `"Seller: Rejected"`).
- `ProductEvidenceBadge`: accepts `status` = `'reviewed' | 'pending' | 'rejected'` (renders `"Evidence: Demo-Reviewed"`, `"Evidence: Pending"`, `"Evidence: Rejected"`).
- `StatusBadge`: supports `kind` (`'seller' | 'evidence' | 'info' | 'neutral'`), `status`, optional custom `label`, and `showSymbol` (default `true`, differentiates seller circles from evidence diamonds without relying solely on color).

```jsx
<SellerStatusBadge status="approved" />
<ProductEvidenceBadge status="pending" />
<ProductEvidenceBadge status="reviewed" />
```

### `LoadingIndicator`
- **Props**: `label` (defaults to `'Loading…'`), `size` (`'sm' | 'md' | 'lg'`), `inline` (boolean), `hideLabel` (boolean, preserves screen-reader label via `.sr-only`).
- Renders with `role="status"` and `aria-live="polite"`.

### `EmptyState`
- **Props**: `title`, `description`, `icon` (optional SVG/element), `action` (optional `<Button>`), `compact` (boolean).

### `ErrorState`
- **Props**: `title`, `message`, `onRetry` (renders an outline retry `<Button>`), `retryLabel`, `action`, `compact` (boolean).
- Renders with `role="alert"`.

## 4. Accessibility & Motion Notes

- Always provide concise, descriptive `label` text for `TextField` and real heading levels (`headingAs`) inside `CardHeader`.
- Do not override `:focus-visible` outlines with `outline: none`.
- Avoid adding CSS keyframe animations without matching `@media (prefers-reduced-motion: reduce)` handling.

## 5. Visual Component Specimen

Navigate to `/design-system` when running `npm run dev` to inspect all tokens, button states, form validation states, distinct seller vs product-evidence badges, loading indicators, empty states, and error states across desktop, tablet, and mobile viewports.

