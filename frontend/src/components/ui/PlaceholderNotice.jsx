import { Card, CardBody, CardFooter, CardHeader } from './Card'

function PlaceholderNotice({ title, description, ownerNote }) {
  return (
    <Card as="section" accent="gold" aria-labelledby="placeholder-heading">
      <CardHeader
        headingAs="h1"
        headingId="placeholder-heading"
        title={title}
      />
      <CardBody>
        <p>{description}</p>
      </CardBody>
      {ownerNote ? <CardFooter>{ownerNote}</CardFooter> : null}
    </Card>
  )
}

export default PlaceholderNotice
