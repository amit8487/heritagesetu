import { Link } from 'react-router-dom'
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  StatusBadge,
} from '../components/ui'

export function NotFoundPage() {
  return (
    <Card as="section" accent="gold" aria-labelledby="not-found-heading">
      <CardHeader
        headingAs="h1"
        headingId="not-found-heading"
        title="Page Not Found"
        subtitle="The page you requested could not be located."
        action={<StatusBadge kind="info" status="info" label="404" />}
      />
      <CardBody>
        <p>
          Check the web address or continue browsing craft stories and
          marketplace routes from a known page.
        </p>
      </CardBody>
      <CardFooter>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--hs-space-3)' }}>
          <Button as={Link} to="/" variant="primary" size="sm">
            Back to Home
          </Button>
          <Button as={Link} to="/crafts" variant="outline" size="sm">
            Explore Crafts
          </Button>
        </div>
      </CardFooter>
    </Card>
  )
}

export default NotFoundPage
