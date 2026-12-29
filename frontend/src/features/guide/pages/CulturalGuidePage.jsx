import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, ErrorState, LoadingIndicator } from '../../../components/ui'
import { GuideMessageCard } from '../components/GuideMessageCard.jsx'
import {
  askCulturalGuide,
  GUIDE_MAX_QUESTION_LENGTH,
} from '../services/guideService.js'
import styles from './CulturalGuidePage.module.css'

const STARTER_PROMPTS = [
  'How are Banarasi silk sarees woven in Varanasi?',
  'What distinguishes Lucknowi chikankari embroidery?',
  'Tell me about Moradabad brassware traditions.',
  'Show Banarasi saree offers under ₹2200.',
]

export function CulturalGuidePage() {
  const inputId = useId()
  const [messages, setMessages] = useState([])
  const [conversationId, setConversationId] = useState(null)
  const [draftQuestion, setDraftQuestion] = useState('')
  const [validationError, setValidationError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [failedTurnQuestion, setFailedTurnQuestion] = useState('')

  const abortControllerRef = useRef(null)
  const threadEndRef = useRef(null)
  const textareaRef = useRef(null)
  const conversationIdRef = useRef(conversationId)

  useEffect(() => {
    conversationIdRef.current = conversationId
  }, [conversationId])

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Cultural Guide — HeritageSetu'
    return () => {
      document.title = previousTitle
      abortControllerRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (messages.length === 0 && !isSubmitting && !requestError) return
    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    threadEndRef.current?.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'end',
    })
  }, [messages.length, isSubmitting, requestError])

  const sendQuestion = useCallback(
    async (rawText, { appendUserMessage = true } = {}) => {
      if (isSubmitting) return

      const cleaned = String(rawText ?? '').trim()
      if (!cleaned) {
        setValidationError('Please enter a question to ask the Cultural Guide.')
        return
      }
      if (cleaned.length > GUIDE_MAX_QUESTION_LENGTH) {
        setValidationError(
          `Questions must be ${GUIDE_MAX_QUESTION_LENGTH} characters or fewer.`,
        )
        return
      }

      setValidationError('')
      setRequestError('')
      setFailedTurnQuestion('')

      if (appendUserMessage) {
        setMessages((prev) => [
          ...prev,
          {
            id: `user-${Date.now()}-${prev.length}`,
            role: 'user',
            text: cleaned,
          },
        ])
        setDraftQuestion('')
      }

      setIsSubmitting(true)
      abortControllerRef.current?.abort()
      const controller = new AbortController()
      abortControllerRef.current = controller

      try {
        const result = await askCulturalGuide({
          question: cleaned,
          conversationId: conversationIdRef.current,
          signal: controller.signal,
        })

        setConversationId(result.conversation_id)
        setMessages((prev) => [
          ...prev,
          {
            id: `assistant-${Date.now()}-${prev.length}`,
            role: 'assistant',
            text: result.answer,
            sources: result.sources,
            matchedOffers: result.matched_offers,
            used_fallback: result.used_fallback,
            semantic_retrieval_used: result.semantic_retrieval_used,
            retrieval_mode: result.retrieval_mode,
            fallback_reason: result.fallback_reason,
            needs_clarification: result.needs_clarification,
            disclaimer: result.disclaimer,
            followups: result.followups,
          },
        ])
      } catch (error) {
        if (error?.isAborted) {
          setFailedTurnQuestion(cleaned)
          setRequestError('Request was cancelled. You can retry this question.')
          return
        }
        setFailedTurnQuestion(cleaned)
        setRequestError(
          error?.message ||
            'Unable to reach the HeritageSetu Cultural Guide right now. Please try again.',
        )
      } finally {
        setIsSubmitting(false)
      }
    },
    [isSubmitting],
  )

  const handleSubmit = (event) => {
    event.preventDefault()
    sendQuestion(draftQuestion, { appendUserMessage: true })
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      sendQuestion(draftQuestion, { appendUserMessage: true })
    }
  }

  const handleCancelRequest = () => {
    abortControllerRef.current?.abort()
  }

  const handleRetryFailedTurn = () => {
    if (!failedTurnQuestion) return
    sendQuestion(failedTurnQuestion, { appendUserMessage: false })
  }

  const handleNewConversation = () => {
    abortControllerRef.current?.abort()
    setIsSubmitting(false)
    setMessages([])
    setConversationId(null)
    setRequestError('')
    setFailedTurnQuestion('')
    setValidationError('')
    textareaRef.current?.focus()
  }

  const charCount = draftQuestion.length
  const hasConversationStarted = messages.length > 0 || Boolean(conversationId)

  return (
    <div className={styles.page}>
      <nav className={styles.breadcrumbNav} aria-label="Breadcrumb">
        <ol className={styles.breadcrumbList}>
          <li>
            <Link to="/" className={styles.breadcrumbLink}>
              Home
            </Link>
          </li>
          <li aria-hidden="true" className={styles.breadcrumbSep}>
            /
          </li>
          <li className={styles.breadcrumbCurrent} aria-current="page">
            Cultural Guide
          </li>
        </ol>
      </nav>

      <header className={styles.header}>
        <div className={styles.headerText}>
          <p className={styles.eyebrow}>
            Cultural Knowledge &amp; Craft Heritage
          </p>
          <h1 className={styles.title}>HeritageSetu Cultural Guide</h1>
          <p className={styles.subtitle}>
            Ask about Uttar Pradesh’s ODOP craft traditions, weaving and
            metalworking techniques, regional GI heritage, and catalog listings.
          </p>
        </div>

        {hasConversationStarted ? (
          <div className={styles.headerControls}>
            {conversationId ? (
              <span className={styles.sessionIndicator}>
                Active conversation
              </span>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleNewConversation}
            >
              New Conversation
            </Button>
          </div>
        ) : null}
      </header>

      {/* Mandatory Authenticity & Uncertainty Boundary Notice */}
      <aside
        className={styles.boundaryBanner}
        aria-label="Authenticity and verification boundary"
      >
        <p className={styles.boundaryText}>
          Cultural background provides regional heritage context and does not
          prove individual product authenticity or government certification.
          Always inspect an offer&apos;s separate seller approval and product
          evidence records.
        </p>
      </aside>

      {/* Conversation Workspace */}
      <section className={styles.workspace} aria-label="Cultural guide conversation">
        {messages.length === 0 && !isSubmitting && !requestError ? (
          <div className={styles.welcomeBox}>
            <div className={styles.welcomeHeader}>
              <h2 className={styles.welcomeTitle}>
                Explore Documented Craft Heritage
              </h2>
              <p className={styles.welcomeCopy}>
                Select a curated prompt below or type your own question about
                crafts, districts, GI history, or public listings.
              </p>
            </div>

            <div className={styles.starterGrid}>
              {STARTER_PROMPTS.map((promptText) => (
                <button
                  key={promptText}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    sendQuestion(promptText, { appendUserMessage: true })
                  }
                  className={styles.starterButton}
                >
                  <span>{promptText}</span>
                  <span aria-hidden="true" className={styles.starterArrow}>
                    →
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div
            className={styles.threadList}
            aria-live="polite"
            aria-relevant="additions"
          >
            {messages.map((message) => (
              <GuideMessageCard
                key={message.id}
                message={message}
                onSelectFollowup={(text) =>
                  sendQuestion(text, { appendUserMessage: true })
                }
                isBusy={isSubmitting}
              />
            ))}
          </div>
        )}

        {isSubmitting ? (
          <div className={styles.loadingCard} role="status">
            <LoadingIndicator label="Thinking & retrieving cultural sources..." />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCancelRequest}
            >
              Cancel
            </Button>
          </div>
        ) : null}

        {requestError ? (
          <ErrorState
            title="Unable to complete guide request."
            message={requestError}
            onRetry={failedTurnQuestion ? handleRetryFailedTurn : undefined}
            retryLabel="Retry"
            compact
          />
        ) : null}

        <div ref={threadEndRef} aria-hidden="true" />
      </section>

      {/* Accessible Sticky/Bottom Composer */}
      <section className={styles.composerSection} aria-label="Ask the Cultural Guide">
        <form className={styles.composerForm} onSubmit={handleSubmit} noValidate>
          <label htmlFor={inputId} className="sr-only">
            Ask about Uttar Pradesh crafts, techniques, or regional histories
          </label>

          <textarea
            ref={textareaRef}
            id={inputId}
            rows={2}
            maxLength={GUIDE_MAX_QUESTION_LENGTH}
            value={draftQuestion}
            onChange={(event) => {
              setDraftQuestion(event.target.value)
              if (validationError) setValidationError('')
            }}
            onKeyDown={handleKeyDown}
            disabled={isSubmitting}
            placeholder="Ask about Uttar Pradesh crafts, techniques, or regional histories..."
            className={styles.textarea}
            aria-invalid={validationError ? 'true' : undefined}
          />

          <div className={styles.composerFooter}>
            <div className={styles.composerHints}>
              {validationError ? (
                <p className={styles.validationError} role="alert">
                  {validationError}
                </p>
              ) : (
                <p className={styles.helperText}>
                  Press Enter to ask, or Shift+Enter for a new line.
                </p>
              )}
              {charCount > 800 ? (
                <span className={styles.charCounter}>
                  {charCount} / {GUIDE_MAX_QUESTION_LENGTH}
                </span>
              ) : null}
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={isSubmitting}
              disabled={isSubmitting || !draftQuestion.trim()}
            >
              {isSubmitting ? 'Asking Guide...' : 'Ask Guide'}
            </Button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default CulturalGuidePage
