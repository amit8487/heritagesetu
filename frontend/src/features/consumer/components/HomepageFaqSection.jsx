import { useId, useState } from 'react'
import styles from './HomepageFaqSection.module.css'

const FAQ_ITEMS = [
  {
    id: 'what-is-heritagesetu',
    question: 'What is HeritageSetu?',
    answer:
      'HeritageSetu is an Uttar Pradesh One District One Product (ODOP) and cultural heritage marketplace organized around regional craft designs, connecting independent artisans and local workshops directly with buyers.',
  },
  {
    id: 'direct-artisan-purchases',
    question: 'How do direct artisan purchases work?',
    answer:
      'Browse an ODOP craft category, select a specific craft design, compare available artisan offers by price, stock, and provenance details, and place an order directly using a signed-in customer account with server-confirmed pricing and stock reservation.',
  },
  {
    id: 'seller-registration-approval',
    question: 'How do seller registration and approval work?',
    answer:
      'Independent artisans and craft workshops can submit an application at Seller Registration (/seller/register). Every new seller account starts with a pending verification status and must be reviewed and approved by an administrator before publishing public offers.',
  },
  {
    id: 'seller-vs-product-evidence',
    question: 'How is product evidence different from seller approval?',
    answer:
      'Seller approval and individual product evidence are reviewed separately. Approving an artisan account does not automatically verify every product they list, and material updates to an existing listing can trigger fresh evidence review.',
  },
  {
    id: 'qr-provenance-record',
    question: 'What does the QR provenance record show?',
    answer:
      'Each offer links to a public provenance record and scannable QR code showing documented craft details, seller approval status, and product evidence review state. A QR code alone does not prove authenticity, and demo-reviewed evidence is not government certification.',
  },
  {
    id: 'cultural-guide-rag',
    question: 'How does the Cultural Guide work?',
    answer:
      'The HeritageSetu Cultural Guide answers questions about Uttar Pradesh craft histories, weaving and metalworking techniques, and live catalog listings using cited heritage sources while keeping multi-turn conversation context. Cultural context never substitutes for individual product verification.',
  },
]

export function HomepageFaqSection() {
  const baseId = useId()
  const [openItemId, setOpenItemId] = useState(FAQ_ITEMS[0].id)

  const handleToggle = (id) => {
    setOpenItemId((prev) => (prev === id ? null : id))
  }

  return (
    <section
      className={styles.faqSection}
      aria-labelledby="homepage-faq-heading"
    >
      <header className={styles.faqHeader}>
        <p className={styles.eyebrow}>Questions &amp; Transparency</p>
        <h2 id="homepage-faq-heading" className={styles.heading}>
          Frequently Asked Questions
        </h2>
      </header>

      <div className={styles.accordionList}>
        {FAQ_ITEMS.map((item) => {
          const isOpen = openItemId === item.id
          const buttonId = `${baseId}-btn-${item.id}`
          const panelId = `${baseId}-panel-${item.id}`

          return (
            <div key={item.id} className={styles.accordionItem}>
              <h3 className={styles.questionHeading}>
                <button
                  id={buttonId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className={styles.questionButton}
                  onClick={() => handleToggle(item.id)}
                >
                  <span className={styles.questionText}>{item.question}</span>
                  <span className={styles.toggleIcon} aria-hidden="true">
                    {isOpen ? '−' : '+'}
                  </span>
                </button>
              </h3>

              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                hidden={!isOpen}
                className={styles.answerPanel}
              >
                <p className={styles.answerText}>{item.answer}</p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
