import { useEffect, useRef, useState } from 'react'

function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Lightweight IntersectionObserver reveal hook.
 * Immediately reveals elements if reduced motion is preferred or Observer is unsupported,
 * and includes a bounded safety reveal so fast scroll jumps never strand content at opacity 0.
 */
export function useRevealOnScroll({
  threshold = 0.01,
  rootMargin = '120px 0px',
} = {}) {
  const elementRef = useRef(null)
  const [isVisible, setIsVisible] = useState(
    () =>
      prefersReducedMotion() || typeof IntersectionObserver === 'undefined',
  )

  useEffect(() => {
    if (isVisible) return undefined

    const node = elementRef.current
    if (!node) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true)
            observer.disconnect()
            break
          }
        }
      },
      { threshold, rootMargin },
    )

    observer.observe(node)
    const fallbackTimer = setTimeout(() => {
      setIsVisible(true)
      observer.disconnect()
    }, 750)

    return () => {
      clearTimeout(fallbackTimer)
      observer.disconnect()
    }
  }, [isVisible, threshold, rootMargin])

  return [elementRef, isVisible]
}
