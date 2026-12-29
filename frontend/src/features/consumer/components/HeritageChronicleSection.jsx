import { Link } from 'react-router-dom'
import sellerLoomImg from '../../../assets/seller-artisan-loom.jpg'
import storyCraftImg from '../../../assets/story-brass-terracotta-craft.jpg'
import woodPotteryImg from '../../../assets/craft-woodcarving-pottery.jpg'
import { useChronicleReveal } from '../hooks/useChronicleReveal.js'
import {
  GangaYamunaWatermark,
  OrnamentalCornerMotif,
  OrnamentalCrestMotif,
  PathwayIcon,
  PillarIcon,
  UPHorizonIllustration,
  ZariWeavePattern,
} from './HeritageChronicleIllustrations.jsx'
import styles from './HeritageChronicleSection.module.css'

const HERITAGE_CHAPTERS = [
  {
    id: 'kashi-zari',
    chapterBadge: 'Chapter I',
    region: 'Varanasi',
    title: 'Kashi & The Zari Loom',
    description:
      'Along the narrow lanes of Varanasi, handloom weavers interlace silk warp and antique-gold zari threads through patterns refined across generations. On HeritageSetu, visitors browse by traditional craft design first and compare offers from individual weavers directly.',
    linkLabel: 'Explore Crafts',
    linkTo: '/crafts',
    image: sellerLoomImg,
    imageAlt:
      'Traditional wooden handloom in Varanasi weaving deep forest-green silk with floral gold zari brocade and a carved wooden shuttle',
    caption: 'Banarasi silk & zari loom craft tradition',
    archVariant: 'arch',
  },
  {
    id: 'awadhi-chikankari',
    chapterBadge: 'Chapter II',
    region: 'Lucknow',
    title: 'Awadhi Grace & Shadow Work',
    description:
      "In Lucknow's craft quarters, delicate hand-stitched chikankari transforms fine muslin through disciplined needlework and understated tonal relief. HeritageSetu pairs regional craft context with live catalog records so every cultural tradition is grounded before you explore.",
    linkLabel: 'Read Craft Histories in the Cultural Guide',
    linkTo: '/guide',
    image: storyCraftImg,
    imageAlt:
      'Hand-embroidered ivory Lucknow chikankari floral muslin beside engraved brass vessels and earthenware in natural workshop light',
    caption: 'Lucknowi chikankari muslin & regional atelier study',
    archVariant: 'inset',
    cropFocus: 'chikankari',
  },
  {
    id: 'brass-clay-timber',
    chapterBadge: 'Chapter III',
    region: 'Moradabad · Khurja · Saharanpur',
    title: 'Brass, Clay & Carved Timber',
    description:
      'From engraved brassware and glazed wheel-thrown pottery to hand-carved botanical timber blocks, Uttar Pradesh sustains distinct guild disciplines across clusters. HeritageSetu keeps seller verification separate from individual product evidence so provenance stays transparent rather than assumed.',
    linkLabel: 'Browse Regional Catalog',
    linkTo: '/crafts',
    image: woodPotteryImg,
    imageAlt:
      'Hand-carved wooden botanical printing blocks beside handmade terracotta vessels on raw unbleached linen in a sunlit workshop',
    caption: 'Carved timber, pottery, and metalworking traditions',
    archVariant: 'double',
  },
]

const PURPOSE_PILLARS = [
  {
    key: 'artisans',
    title: 'Supporting Regional Artisans',
    description:
      'Connecting independent weavers, metalworkers, and local workshops directly with buyers.',
  },
  {
    key: 'traditions',
    title: 'Uttar Pradesh Craft Traditions',
    description:
      'Highlighting district-rooted handloom, embroidery, brassware, and pottery heritage.',
  },
  {
    key: 'comparison',
    title: 'Transparent Offer Comparison',
    description:
      'Comparing multiple artisan offers side by side beneath a single craft design.',
  },
  {
    key: 'provenance',
    title: 'Clear Product Provenance',
    description:
      'Keeping seller approval distinct from documented product evidence and origin records.',
  },
]

function ChronicleChapterRow({ chapter, index }) {
  const [rowRef, isVisible] = useChronicleReveal({
    threshold: 0.14,
    rootMargin: '0px 0px -32px 0px',
  })

  const isReversed = index % 2 === 1
  const mediaFrameClass =
    chapter.archVariant === 'arch'
      ? styles.frameArch
      : chapter.archVariant === 'inset'
        ? styles.frameInset
        : styles.frameDouble

  return (
    <article
      ref={rowRef}
      className={[
        styles.chapterRow,
        isReversed ? styles.chapterRowReversed : '',
        isVisible ? styles.chapterVisible : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className={styles.timelineNodeWrap} aria-hidden="true">
        <span className={styles.timelineNode}>✦</span>
      </div>

      <figure className={[styles.chapterMedia, mediaFrameClass].join(' ')}>
        <div className={styles.chapterImageViewport}>
          <img
            src={chapter.image}
            alt={chapter.imageAlt}
            className={[
              styles.chapterImage,
              chapter.cropFocus === 'chikankari'
                ? styles.chapterImageChikankari
                : '',
            ]
              .filter(Boolean)
              .join(' ')}
            loading="lazy"
            decoding="async"
          />
        </div>
        <figcaption className={styles.chapterCaption}>
          {chapter.caption}
        </figcaption>
      </figure>

      <div className={styles.chapterBody}>
        <p className={styles.chapterMeta}>
          <span className={styles.chapterBadge}>{chapter.chapterBadge}</span>
          <span className={styles.chapterMetaDot} aria-hidden="true">
            ·
          </span>
          <span className={styles.chapterRegion}>{chapter.region}</span>
        </p>
        <h3 className={styles.chapterTitle}>{chapter.title}</h3>
        <p className={styles.chapterCopy}>{chapter.description}</p>
        <div className={styles.chapterAction}>
          <Link to={chapter.linkTo} className={styles.chapterLink}>
            <span>{chapter.linkLabel}</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  )
}

export function HeritageChronicleSection() {
  const [scrollRef, scrollVisible] = useChronicleReveal({
    threshold: 0.12,
    rootMargin: '0px 0px -24px 0px',
  })

  return (
    <div className={[styles.chronicleWrapper, styles.fullBleedBand].join(' ')}>
      {/* Act 1: Scroll-Unfolding Chapters of Living Heritage */}
      <section
        aria-labelledby="heritage-story-heading"
        className={styles.actOneBand}
      >
        <div className={styles.watermarkLayer} aria-hidden="true">
          <GangaYamunaWatermark className={styles.watermarkSvg} />
        </div>

        <div className={styles.innerContainer}>
          <header className={styles.actOneIntro}>
            <p className={styles.eyebrow}>LIVING HERITAGE OF UTTAR PRADESH</p>
            <h2 id="heritage-story-heading" className={styles.actOneTitle}>
              Every Region Weaves Its Own Chronicle
            </h2>
            <p className={styles.actOneSubtitle}>
              Across Uttar Pradesh, river-valley towns and craft clusters preserve
              techniques shaped by guild mastery, regional materials, and living
              workshops.
            </p>
          </header>

          <div className={styles.timelineStage}>
            <div className={styles.timelineThread} aria-hidden="true" />
            <div className={styles.chapterList}>
              {HERITAGE_CHAPTERS.map((chapter, index) => (
                <ChronicleChapterRow
                  key={chapter.id}
                  chapter={chapter}
                  index={index}
                />
              ))}
            </div>
          </div>

          <p className={styles.truthfulnessNote}>
            Regional cultural chronicle celebrating Uttar Pradesh craft
            heritage; active listings reflect sellers and craft designs
            currently open in the live catalog.
          </p>
        </div>
      </section>

      {/* Act 2: Ornamental Jharokha Discovery Scroll Over Panoramic UP Horizon */}
      <section
        aria-labelledby="discovery-scroll-heading"
        className={styles.actTwoBand}
      >
        <div className={styles.innerContainer}>
          <div
            ref={scrollRef}
            className={[
              styles.discoveryStage,
              scrollVisible ? styles.discoveryVisible : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <p className={styles.discoveryPrompt}>
              NOT SURE WHERE TO BEGIN? FOLLOW THE CRAFT.
            </p>

            <div className={styles.ornateScrollCard}>
              <OrnamentalCornerMotif
                className={[styles.cornerMotif, styles.cornerTopLeft].join(' ')}
              />
              <OrnamentalCornerMotif
                className={[styles.cornerMotif, styles.cornerTopRight].join(
                  ' ',
                )}
              />
              <OrnamentalCornerMotif
                className={[styles.cornerMotif, styles.cornerBottomRight].join(
                  ' ',
                )}
              />
              <OrnamentalCornerMotif
                className={[styles.cornerMotif, styles.cornerBottomLeft].join(
                  ' ',
                )}
              />

              <div className={styles.ornateHeader}>
                <OrnamentalCrestMotif className={styles.crestMotif} />
                <h2
                  id="discovery-scroll-heading"
                  className={styles.discoveryHeading}
                >
                  Choose Your Path Through HeritageSetu
                </h2>
              </div>

              <div className={styles.pathwayList}>
                <Link to="/crafts" className={styles.pathwayLink}>
                  <span className={styles.pathwayIconWrap}>
                    <PathwayIcon
                      variant="loom"
                      className={styles.pathwayIcon}
                    />
                  </span>
                  <span className={styles.pathwayTextGroup}>
                    <span className={styles.pathwayTitle}>
                      Discover Regional Craft Designs
                    </span>
                    <span className={styles.pathwaySub}>
                      Browse UP craft traditions and compare live artisan
                      offers side by side
                    </span>
                  </span>
                  <span className={styles.pathwayArrow} aria-hidden="true">
                    →
                  </span>
                </Link>

                <Link to="/guide" className={styles.pathwayLink}>
                  <span className={styles.pathwayIconWrap}>
                    <PathwayIcon
                      variant="scroll"
                      className={styles.pathwayIcon}
                    />
                  </span>
                  <span className={styles.pathwayTextGroup}>
                    <span className={styles.pathwayTitle}>
                      Ask the Cultural Heritage Guide
                    </span>
                    <span className={styles.pathwaySub}>
                      Read documented weaving histories, regional records, and
                      GI craft context
                    </span>
                  </span>
                  <span className={styles.pathwayArrow} aria-hidden="true">
                    →
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.horizonBackdrop} aria-hidden="true">
          <UPHorizonIllustration className={styles.horizonSvg} />
        </div>
      </section>

      {/* Act 3: Full-Bleed Deep Terracotta Heritage Band */}
      <section
        aria-labelledby="living-heritage-heading"
        className={styles.actThreeBand}
      >
        <div className={styles.zariOverlay} aria-hidden="true">
          <ZariWeavePattern className={styles.zariSvg} />
        </div>

        <div className={styles.innerContainer}>
          <h2 id="living-heritage-heading" className={styles.actThreeTitle}>
            <span className={styles.actThreeDiamond} aria-hidden="true">
              ✦
            </span>
            <span>BUILT FOR LIVING HERITAGE</span>
            <span className={styles.actThreeDiamond} aria-hidden="true">
              ✦
            </span>
          </h2>

          <ul className={styles.pillarGrid}>
            {PURPOSE_PILLARS.map((pillar) => (
              <li key={pillar.key} className={styles.pillarItem}>
                <span className={styles.pillarIconWrap} aria-hidden="true">
                  <PillarIcon
                    variant={pillar.key}
                    className={styles.pillarIcon}
                  />
                </span>
                <h3 className={styles.pillarTitle}>{pillar.title}</h3>
                <p className={styles.pillarCopy}>{pillar.description}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
