import { Link } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  StatusBadge,
} from '../../components/ui'
import styles from './SellerDashboard.module.css'

export function SellerSectionPlaceholderPage({
  title,
  subtitle,
  description,
  plannedCapabilities = [],
}) {
  return (
    <div className={styles.pageStack}>
      <Card as="section" accent="gold" aria-labelledby="seller-section-heading">
        <CardHeader
          headingAs="h1"
          headingId="seller-section-heading"
          title={title}
          subtitle={subtitle}
          action={<StatusBadge kind="info" status="info" label="Development Phase" />}
        />

        <CardBody>
          <div className={styles.phaseBanner} role="note">
            This feature is unavailable during the current development phase. No mock
            data or placeholder records are displayed.
          </div>

          <p className={styles.moduleSummary}>{description}</p>

          {plannedCapabilities.length > 0 ? (
            <ul className={styles.scopeList}>
              {plannedCapabilities.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </CardBody>

        <CardFooter>
          <Button as={Link} to="/seller" variant="secondary" size="sm">
            Return to Overview
          </Button>
          <Button as={Link} to="/seller/profile" variant="outline" size="sm">
            View My Profile
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}

export default SellerSectionPlaceholderPage
