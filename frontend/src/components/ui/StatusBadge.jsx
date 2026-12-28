import styles from './StatusBadge.module.css'

const SELLER_STATUS_MAP = {
  approved: {
    label: 'Seller: Approved',
    tone: 'approved',
    symbol: '●',
  },
  pending: {
    label: 'Seller: Pending Review',
    tone: 'pending',
    symbol: '○',
  },
  rejected: {
    label: 'Seller: Rejected',
    tone: 'rejected',
    symbol: '✕',
  },
}

const EVIDENCE_STATUS_MAP = {
  reviewed: {
    label: 'Evidence: Demo-Reviewed',
    tone: 'reviewed',
    symbol: '◆',
  },
  pending: {
    label: 'Evidence: Pending',
    tone: 'pending',
    symbol: '◇',
  },
  rejected: {
    label: 'Evidence: Rejected',
    tone: 'rejected',
    symbol: '✕',
  },
}

const GENERIC_TONE_MAP = {
  approved: 'approved',
  reviewed: 'reviewed',
  pending: 'pending',
  rejected: 'rejected',
  info: 'info',
}

function resolveBadgeMeta(kind, status, customLabel) {
  const normalized =
    typeof status === 'string' ? status.trim().toLowerCase() : ''

  if (kind === 'seller') {
    const entry = SELLER_STATUS_MAP[normalized] || {
      label: status ? `Seller: ${status}` : 'Seller: Pending Review',
      tone: 'pending',
      symbol: '○',
    }
    return {
      label: customLabel || entry.label,
      tone: entry.tone,
      symbol: entry.symbol,
    }
  }

  if (kind === 'evidence') {
    const entry = EVIDENCE_STATUS_MAP[normalized] || {
      label: status ? `Evidence: ${status}` : 'Evidence: Pending',
      tone: 'pending',
      symbol: '◇',
    }
    return {
      label: customLabel || entry.label,
      tone: entry.tone,
      symbol: entry.symbol,
    }
  }

  return {
    label: customLabel || status || (kind === 'info' ? 'Notice' : 'Status'),
    tone: GENERIC_TONE_MAP[normalized] || (kind === 'info' ? 'info' : 'pending'),
    symbol: '•',
  }
}

export function StatusBadge({
  kind = 'neutral',
  status = 'pending',
  label,
  showSymbol = true,
  className = '',
  ...rest
}) {
  const resolved = resolveBadgeMeta(kind, status, label)
  const toneClass = styles[resolved.tone] || styles.pending

  return (
    <span
      className={[styles.badge, toneClass, className].filter(Boolean).join(' ')}
      {...rest}
    >
      {showSymbol ? (
        <span className={styles.symbol} aria-hidden="true">
          {resolved.symbol}
        </span>
      ) : null}
      <span>{resolved.label}</span>
    </span>
  )
}

export function SellerStatusBadge({ status = 'pending', ...rest }) {
  return <StatusBadge kind="seller" status={status} {...rest} />
}

export function ProductEvidenceBadge({ status = 'pending', ...rest }) {
  return <StatusBadge kind="evidence" status={status} {...rest} />
}

export default StatusBadge
