import { useState } from 'react'
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  EmptyState,
  ErrorState,
  LoadingIndicator,
  ProductEvidenceBadge,
  SellerStatusBadge,
  StatusBadge,
  TextField,
} from './index'
import styles from './DesignSystemPreview.module.css'

const PALETTE_SWATCHES = [
  { name: 'Ivory Canvas', token: '--hs-color-ivory', hex: '#F8F3E8' },
  { name: 'Terracotta', token: '--hs-color-terracotta', hex: '#7D3528' },
  { name: 'Forest Green', token: '--hs-color-forest', hex: '#234638' },
  { name: 'Antique Gold', token: '--hs-color-gold', hex: '#BB9655' },
  { name: 'Charcoal Ink', token: '--hs-color-charcoal', hex: '#29231F' },
]

function DesignSystemPreview() {
  const [sampleValue, setSampleValue] = useState('')
  const [isLoadingDemo, setIsLoadingDemo] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  const sampleError =
    sampleValue.trim().length > 0 && sampleValue.trim().length < 3
      ? 'Enter at least 3 characters to clear this validation example.'
      : ''

  return (
    <div className={styles.page}>
      <section className={styles.intro} aria-labelledby="ds-heading">
        <h1 id="ds-heading" className={styles.title}>
          HeritageSetu UI Foundations
        </h1>
        <p className={styles.lead}>
          Internal reference specimen for shared design tokens and reusable
          components. Placeholder strings below do not represent real listings
          or verification claims.
        </p>
        <div className="hs-ornament-rule" aria-hidden="true">
          ❖
        </div>
      </section>

      <Card accent="gold">
        <CardHeader
          title="Brand Palette & Tokens"
          subtitle="Defined once in src/styles/tokens.css"
        />
        <CardBody>
          <div className={styles.swatchGrid}>
            {PALETTE_SWATCHES.map((swatch) => (
              <div key={swatch.token} className={styles.swatch}>
                <div
                  className={styles.swatchColor}
                  style={{ backgroundColor: swatch.hex }}
                  aria-hidden="true"
                />
                <div className={styles.swatchMeta}>
                  <div className={styles.swatchName}>{swatch.name}</div>
                  <div className={styles.swatchHex}>{swatch.hex}</div>
                </div>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      <div className={styles.sectionGrid}>
        <Card accent="terracotta">
          <CardHeader
            title="Buttons"
            subtitle="Variants, sizes, disabled & loading state"
          />
          <CardBody>
            <div className={styles.row}>
              <Button variant="primary">Primary Action</Button>
              <Button variant="secondary">Secondary Action</Button>
              <Button variant="outline">Outline Action</Button>
            </div>
            <div className={styles.row}>
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
            </div>
            <div className={styles.row}>
              <Button
                variant="primary"
                loading={isLoadingDemo}
                loadingText="Working…"
                onClick={() => setIsLoadingDemo((prev) => !prev)}
              >
                Toggle Loading State
              </Button>
              {isLoadingDemo ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsLoadingDemo(false)}
                >
                  Reset
                </Button>
              ) : null}
              <Button variant="outline" disabled>
                Disabled
              </Button>
            </div>
          </CardBody>
        </Card>

        <Card accent="forest">
          <CardHeader
            title="Status Badges"
            subtitle="Strictly separated seller vs product-evidence states"
          />
          <CardBody>
            <div className={styles.stack}>
              <div>
                <p className={styles.groupLabel}>Seller Verification States</p>
                <div className={styles.row}>
                  <SellerStatusBadge status="approved" />
                  <SellerStatusBadge status="pending" />
                  <SellerStatusBadge status="rejected" />
                </div>
              </div>

              <div>
                <p className={styles.groupLabel}>Product Evidence States</p>
                <div className={styles.row}>
                  <ProductEvidenceBadge status="reviewed" />
                  <ProductEvidenceBadge status="pending" />
                  <ProductEvidenceBadge status="rejected" />
                </div>
              </div>

              <div>
                <p className={styles.groupLabel}>Informational State</p>
                <div className={styles.row}>
                  <StatusBadge kind="info" status="info" label="Reference Only" />
                </div>
              </div>
            </div>
          </CardBody>
          <CardFooter>
            <span className={styles.caption}>
              Seller approval never certifies individual product authenticity or
              implies government certification.
            </span>
          </CardFooter>
        </Card>
      </div>

      <div className={styles.sectionGrid}>
        <Card>
          <CardHeader
            title="Text Inputs & Form Fields"
            subtitle="Accessible labels, hints, validation errors & multiline"
          />
          <CardBody>
            <TextField
              label="Validated Field Example"
              placeholder="Type 1-2 characters to preview error…"
              value={sampleValue}
              onChange={(e) => setSampleValue(e.target.value)}
              hint="Requires 3 or more characters when non-empty."
              error={sampleError}
              required
            />
            <TextField
              label="Disabled Input Example"
              value="Locked value"
              disabled
            />
            <TextField
              label="Multiline Notes Example"
              placeholder="Optional description text…"
              multiline
              rows={3}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Feedback States"
            subtitle="Loading indicators, empty states & error recovery"
          />
          <CardBody>
            <LoadingIndicator label="Loading sample panel…" size="md" inline />
            <EmptyState
              compact
              title="Empty View Placeholder"
              description="Displays when a filtered list or queue has zero matching records."
              action={
                <Button variant="outline" size="sm">
                  Sample Action
                </Button>
              }
            />
            <ErrorState
              compact
              title="Sample Error Notice"
              message={`Simulated recoverable error (retry triggered ${retryCount} time${retryCount === 1 ? '' : 's'}).`}
              onRetry={() => setRetryCount((count) => count + 1)}
            />
          </CardBody>
        </Card>
      </div>
    </div>
  )
}

export default DesignSystemPreview
