import { useEffect, useRef, useState } from 'react'

function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Scroll-triggered reveal hook for Chronicle chapters and storytelling nodes.
 * Uses IntersectionObserver paired with a lightweight passive scroll check so
 * chapters smoothly unfold during natural scrolling and still reveal reliably
 * under rapid scrolling, while remaining immediate under reduced-motion preferences.
 */
export function useChronicleReveal({
  threshold = 0.14,
  rootMargin = '0px 0px -36px 0px',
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

    const revealIfInView = () => {
      const rect = node.getBoundingClientRect()
      const viewportHeight =
        window.innerHeight || document.documentElement.clientHeight || 0
      if (rect.top <= viewportHeight * 0.94) {
        setIsVisible(true)
        return true
      }
      return false
    }

    if (revealIfInView()) {
      return undefined
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= 0) {
            setIsVisible(true)
            observer.disconnect()
            break
          }
        }
      },
      { threshold, rootMargin },
    )

    observer.observe(node)

    let ticking = false
    const handleScrollOrResize = () => {
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(() => {
        ticking = false
        if (revealIfInView()) {
          observer.disconnect()
          window.removeEventListener('scroll', handleScrollOrResize)
          window.removeEventListener('resize', handleScrollOrResize)
        }
      })
    }

    window.addEventListener('scroll', handleScrollOrResize, { passive: true })
    window.addEventListener('resize', handleScrollOrResize, { passive: true })

    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', handleScrollOrResize)
      window.removeEventListener('resize', handleScrollOrResize)
    }
  }, [isVisible, threshold, rootMargin])

  return [elementRef, isVisible]
}
