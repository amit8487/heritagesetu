import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import consumerCraftImg from '../../../assets/consumer-craft-heritage.jpg'
import heroAtelierImg from '../../../assets/hero-indian-artisan-heritage.jpg'
import sellerLoomImg from '../../../assets/seller-artisan-loom.jpg'
import brassAtelierImg from '../../../assets/story-brass-terracotta-craft.jpg'
import { Button } from '../../../components/ui'
import styles from './HeroCarousel.module.css'

const AUTO_ADVANCE_MS = 2000

function getReducedMotionPreference() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function KannaujHeroPosterArtwork() {
  return (
    <svg
      className={styles.heroSvgArtwork}
      viewBox="0 0 1440 720"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="hsKannaujBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1e1714" />
          <stop offset="52%" stopColor="#3c221b" />
          <stop offset="100%" stopColor="#1e352b" />
        </linearGradient>
        <radialGradient id="hsKannaujGlow" cx="0.72" cy="0.46" r="0.46">
          <stop offset="0%" stopColor="#bb9655" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#bb9655" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="1440" height="720" fill="url(#hsKannaujBg)" />
      <rect width="1440" height="720" fill="url(#hsKannaujGlow)" />

      {/* Subtle architectural arch & copper deg-bhapka stills composition on right side */}
      <g opacity="0.88">
        <path
          d="M840 650 V260 C840 130 1290 130 1290 260 V650"
          stroke="#bb9655"
          strokeOpacity="0.35"
          strokeWidth="2"
          fill="#261c18"
          fillOpacity="0.48"
        />
        <path
          d="M875 650 V280 C875 170 1255 170 1255 280 V650"
          stroke="#bb9655"
          strokeOpacity="0.22"
          strokeWidth="1.2"
          strokeDasharray="6 6"
        />

        {/* Traditional copper distillation alembic (deg) & receiver (bhapka) silhouettes */}
        <ellipse
          cx="970"
          cy="495"
          rx="95"
          ry="74"
          fill="#7d3528"
          fillOpacity="0.58"
          stroke="#bb9655"
          strokeWidth="2"
        />
        <path
          d="M932 426 H1008 L992 380 H948 Z"
          fill="#bb9655"
          fillOpacity="0.45"
          stroke="#f6eedc"
          strokeOpacity="0.65"
          strokeWidth="1.5"
        />
        {/* Bamboo condenser chonga connecting deg to crystal flacon */}
        <path
          d="M982 380 C1040 340, 1110 385, 1158 430"
          stroke="#bb9655"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* Ornate glass ittardan flacon */}
        <path
          d="M1115 510 C1115 452, 1142 426, 1168 414 C1194 426, 1221 452, 1221 510 C1221 555, 1198 582, 1168 582 C1138 582, 1115 555, 1115 510 Z"
          fill="#f6eedc"
          fillOpacity="0.14"
          stroke="#bb9655"
          strokeWidth="2.2"
        />
        <path
          d="M1168 310 C1178 338, 1178 370, 1168 398 C1158 370, 1158 338, 1168 310 Z"
          fill="#bb9655"
          fillOpacity="0.55"
          stroke="#f6eedc"
          strokeOpacity="0.7"
          strokeWidth="1.5"
        />

        {/* Botanical rose & sandalwood accents */}
        <circle cx="1065" cy="542" r="24" fill="#7d3528" fillOpacity="0.55" stroke="#bb9655" strokeWidth="1.4" />
        <circle cx="1065" cy="542" r="10" fill="#bb9655" fillOpacity="0.6" />
        <path
          d="M840 600 H1290"
          stroke="#bb9655"
          strokeOpacity="0.4"
          strokeWidth="1.5"
        />
      </g>
    </svg>
  )
}

const HERO_SLIDES = [
  {
    id: 'heritage-overview',
    eyebrow: 'Uttar Pradesh Craft Heritage',
    title: 'Discover the hands behind the heritage.',
    copy: 'HeritageSetu brings together living craft traditions across Uttar Pradesh, connecting customers directly with regional artisans and documented cultural histories.',
    primaryCta: { label: 'Explore Crafts', to: '/crafts' },
    secondaryCta: {
      label: 'Discover Cultural Heritage',
      to: '/guide',
    },
    image: heroAtelierImg,
    imageAlt:
      'Traditional Uttar Pradesh handloom workshop bathed in morning sunlight, weaving crimson and antique-gold silk brocade',
    objectPosition: 'center center',
  },
  {
    id: 'up-districts',
    eyebrow: 'One District One Product · Uttar Pradesh',
    title: "Living Crafts Across Uttar Pradesh's Districts",
    copy: 'Explore regional craft categories spanning Varanasi, Lucknow, Kannauj, Moradabad, Khurja, Bhadohi, and Saharanpur—with transparent offers beneath each craft design.',
    primaryCta: { label: 'Explore All Crafts', to: '/crafts' },
    secondaryCta: null,
    image: consumerCraftImg,
    imageAlt:
      'Folded handwoven terracotta silk brocade alongside raw cotton textiles and brass spools on carved timber',
    objectPosition: 'center center',
  },
  {
    id: 'banarasi-saree',
    eyebrow: 'Varanasi Handloom Cluster',
    title: 'Banarasi Sarees Woven on Heritage Looms',
    copy: 'Discover distinct Katan Jangla, Kadwa Butidar, Kora Organza, and Khaddi Georgette saree designs, comparing multiple Varanasi weavers side by side.',
    primaryCta: {
      label: 'Explore Banarasi Sarees',
      to: '/crafts/category/banarasi-saree',
    },
    secondaryCta: null,
    image: sellerLoomImg,
    imageAlt:
      'Seasoned wooden handloom weaving emerald-green silk brocade with antique-gold floral zari motifs in Varanasi',
    objectPosition: 'center center',
  },
  {
    id: 'kannauj-attar',
    eyebrow: 'Kannauj Botanical Perfumery',
    title: 'Kannauj Attar: Traditional Steam-Distilled Fragrances',
    copy: 'Experience age-old hydro-distillation craftsmanship where delicate rose petals and monsoon earth aromatics condense cleanly into aged sandalwood base oil.',
    primaryCta: {
      label: 'Explore Kannauj Attar',
      to: '/crafts/category/kannauj-attar',
    },
    secondaryCta: null,
    artwork: 'kannauj-attar',
    imageAlt:
      'Editorial illustration of traditional Kannauj copper deg-bhapka distillation stills and botanical glass ittardan flacon',
  },
  {
    id: 'moradabad-brass',
    eyebrow: 'Moradabad Metalworking Cluster',
    title: 'Moradabad Brassware & Hand-Chiselled Nakshi',
    copy: 'Inspect spun and cast brass urns, jaali lanterns, and ceremonial thalis engraved with freehand botanical scrollwork and clear provenance documentation.',
    primaryCta: {
      label: 'Explore Moradabad Brassware',
      to: '/crafts/category/moradabad-brassware',
    },
    secondaryCta: null,
    image: brassAtelierImg,
    imageAlt:
      'Hand-engraved Moradabad brass urn and nakshi metal bowl beside regional craft studio vessels',
    objectPosition: '54% 48%',
  },
]

export function HeroCarousel() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    getReducedMotionPreference,
  )
  const [isPlaying, setIsPlaying] = useState(
    () => !getReducedMotionPreference(),
  )
  const [isHovered, setIsHovered] = useState(false)
  const [isFocusWithin, setIsFocusWithin] = useState(false)
  const [isTabHidden, setIsTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false,
  )

  const containerRef = useRef(null)
  const totalSlides = HERO_SLIDES.length

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined
    }
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handleMotionChange = (event) => {
      setPrefersReducedMotion(event.matches)
      if (event.matches) {
        setIsPlaying(false)
      }
    }
    mediaQuery.addEventListener('change', handleMotionChange)
    return () => mediaQuery.removeEventListener('change', handleMotionChange)
  }, [])

  useEffect(() => {
    const handleVisibility = () => {
      setIsTabHidden(document.hidden)
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [])

  const goToNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % totalSlides)
  }, [totalSlides])

  const goToPrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides)
  }, [totalSlides])

  const shouldAutoAdvance =
    isPlaying &&
    !prefersReducedMotion &&
    !isHovered &&
    !isFocusWithin &&
    !isTabHidden

  useEffect(() => {
    if (!shouldAutoAdvance) return undefined
    const timer = window.setInterval(goToNext, AUTO_ADVANCE_MS)
    return () => window.clearInterval(timer)
  }, [shouldAutoAdvance, goToNext])

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      goToPrev()
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      goToNext()
    }
  }

  const handleBlurCapture = (event) => {
    if (
      containerRef.current &&
      !containerRef.current.contains(event.relatedTarget)
    ) {
      setIsFocusWithin(false)
    }
  }

  const currentSlide = HERO_SLIDES[activeIndex]

  return (
    <section
      ref={containerRef}
      className={styles.heroCarousel}
      aria-roledescription="carousel"
      aria-label="Featured Uttar Pradesh Craft Traditions"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsFocusWithin(true)}
      onBlurCapture={handleBlurCapture}
      onKeyDown={handleKeyDown}
    >
      <div className={styles.slidesTrack}>
        {HERO_SLIDES.map((slide, index) => {
          const isActive = index === activeIndex
          const HeadingTag = isActive ? 'h1' : 'h2'

          return (
            <div
              key={slide.id}
              className={[
                styles.slide,
                isActive ? styles.slideActive : styles.slideInactive,
              ].join(' ')}
              aria-hidden={!isActive}
              role="group"
              aria-roledescription="slide"
              aria-label={`Slide ${index + 1} of ${totalSlides}: ${slide.title}`}
            >
              {slide.artwork === 'kannauj-attar' ? (
                <KannaujHeroPosterArtwork />
              ) : (
                <img
                  src={slide.image}
                  alt={slide.imageAlt}
                  className={styles.heroImage}
                  style={
                    slide.objectPosition
                      ? { objectPosition: slide.objectPosition }
                      : undefined
                  }
                  loading={index === 0 ? 'eager' : 'lazy'}
                  fetchPriority={index === 0 ? 'high' : 'auto'}
                  decoding="async"
                />
              )}

              <div className={styles.heroScrim} aria-hidden="true" />

              <div className={styles.heroContent}>
                <p className={styles.heroEyebrow}>{slide.eyebrow}</p>
                <HeadingTag className={styles.heroTitle}>
                  {slide.title}
                </HeadingTag>
                <p className={styles.heroLead}>{slide.copy}</p>

                <div className={styles.heroActions}>
                  <Button
                    as={Link}
                    to={slide.primaryCta.to}
                    variant="primary"
                    size="md"
                    tabIndex={isActive ? 0 : -1}
                  >
                    {slide.primaryCta.label}
                  </Button>
                  {slide.secondaryCta ? (
                    <Button
                      as={Link}
                      to={slide.secondaryCta.to}
                      variant="outline"
                      size="md"
                      tabIndex={isActive ? 0 : -1}
                      className={styles.heroSecondaryCta}
                    >
                      {slide.secondaryCta.label}
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Live region announcing slide changes politely for screen readers */}
      <p className="sr-only" aria-live="polite">
        Showing slide {activeIndex + 1} of {totalSlides}: {currentSlide.title}
      </p>

      {/* Accessible Carousel Controls Bar */}
      <div className={styles.controlsBar}>
        <button
          type="button"
          className={styles.arrowBtn}
          onClick={goToPrev}
          aria-label="Previous slide"
        >
          ←
        </button>

        <div className={styles.dotsGroup} role="group" aria-label="Slide selector">
          {HERO_SLIDES.map((slide, index) => {
            const isSelected = index === activeIndex
            return (
              <button
                key={slide.id}
                type="button"
                className={styles.dotButton}
                aria-label={`Go to slide ${index + 1}`}
                aria-current={isSelected ? 'true' : undefined}
                onClick={() => setActiveIndex(index)}
              >
                <span
                  className={[
                    styles.dotVisual,
                    isSelected ? styles.dotVisualActive : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-hidden="true"
                />
              </button>
            )
          })}
        </div>

        <button
          type="button"
          className={styles.pauseBtn}
          aria-pressed={!isPlaying}
          aria-label={isPlaying ? 'Pause slideshow' : 'Play slideshow'}
          onClick={() => setIsPlaying((prev) => !prev)}
        >
          {isPlaying ? 'Pause' : 'Play'}
        </button>

        <button
          type="button"
          className={styles.arrowBtn}
          onClick={goToNext}
          aria-label="Next slide"
        >
          →
        </button>
      </div>
    </section>
  )
}
