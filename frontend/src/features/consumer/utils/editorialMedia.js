import catBanarasiImg from '../../../assets/crafts/cat-banarasi-saree.jpg'
import catBhadohiImg from '../../../assets/crafts/cat-bhadohi-carpet.jpg'
import catKannaujImg from '../../../assets/crafts/cat-kannauj-attar.jpg'
import catKhurjaImg from '../../../assets/crafts/cat-khurja-pottery.jpg'
import catChikankariImg from '../../../assets/crafts/cat-lucknow-chikankari.jpg'
import catMoradabadImg from '../../../assets/crafts/cat-moradabad-brassware.jpg'
import catSaharanpurImg from '../../../assets/crafts/cat-saharanpur-wood-carving.jpg'
import design10Img from '../../../assets/crafts/design-10-banarasi-classic.jpg'
import design11Img from '../../../assets/crafts/design-11-katan-jangla.jpg'
import design12Img from '../../../assets/crafts/design-12-kadwa-butidar.jpg'
import design13Img from '../../../assets/crafts/design-13-tanchoi-brocade.jpg'
import design14Img from '../../../assets/crafts/design-14-kora-organza.jpg'
import design27Img from '../../../assets/crafts/design-27-khaddi-georgette.jpg'
import consumerCraftImg from '../../../assets/consumer-craft-heritage.jpg'
import woodPotteryImg from '../../../assets/craft-woodcarving-pottery.jpg'
import heroCraftImg from '../../../assets/hero-indian-artisan-heritage.jpg'
import brassTerracottaImg from '../../../assets/story-brass-terracotta-craft.jpg'

function svgToDataUri(svgMarkup) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    svgMarkup.replace(/\s+/g, ' ').trim(),
  )}`
}

const NEUTRAL_HERITAGE_SVG = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" fill="none">
  <rect width="640" height="480" fill="#F2ECE0"/>
  <rect x="20" y="20" width="600" height="440" rx="14" stroke="#BB9655" stroke-opacity="0.55" stroke-width="1.5"/>
  <path d="M180 370 V190 C180 118 460 118 460 190 V370 Z" fill="#FFFDF8" stroke="#7D3528" stroke-width="2"/>
  <path d="M320 172 L374 238 L320 304 L266 238 Z" fill="#F6EEDC" stroke="#BB9655" stroke-width="2"/>
  <circle cx="320" cy="238" r="14" fill="#234638" fill-opacity="0.2" stroke="#234638" stroke-width="1.8"/>
  <text x="320" y="416" text-anchor="middle" font-family="Georgia, serif" font-size="15" letter-spacing="3" fill="#5B4115">UTTAR PRADESH CRAFT HERITAGE</text>
</svg>
`)

/**
 * Distinct category-level editorial images (zero repetition across /crafts).
 */
export const CATEGORY_MEDIA_BY_CRAFT = {
  'banarasi saree': {
    src: catBanarasiImg,
    alt: 'Representative craft imagery: crimson and antique-gold woven Banarasi silk brocade saree folded on teak wood',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  'bhadohi carpet': {
    src: catBhadohiImg,
    alt: 'Representative craft imagery: hand-knotted terracotta, ivory, and forest-green Bhadohi Persian medallion wool carpet',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  'kannauj attar': {
    src: catKannaujImg,
    alt: 'Representative craft imagery: traditional Kannauj cut-glass attar flacons filled with amber botanical oil beside pink Damascus roses and copper deg still',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  'khurja pottery': {
    src: catKhurjaImg,
    alt: 'Representative craft imagery: hand-painted Mughal cobalt-blue and turquoise glazed Khurja ceramic jar and cup on linen',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  'lucknow chikankari': {
    src: catChikankariImg,
    alt: 'Representative craft imagery: delicate white-on-ivory Lucknow chikankari floral muslin taut in an embroidery hoop beside cotton thread and needle',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  'moradabad brassware': {
    src: catMoradabadImg,
    alt: 'Representative craft imagery: hand-engraved nakshi Moradabad heritage brass pitcher and footed bowl on aged teak',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  'saharanpur wood carving': {
    src: catSaharanpurImg,
    alt: 'Representative craft imagery: hand-carved seasoned sheesham rosewood latticework floral panel beside woodcarving gouge chisels',
    objectPosition: 'center center',
    isRepresentative: true,
  },
}

/**
 * Exact design_id -> craft-accurate visual map.
 * Seeded Banarasi Sarees (10, 11, 12, 13, 14, 27) each have bespoke generated photos;
 * remaining seeded IDs map strictly to craft-accurate non-colliding visuals while
 * additional dedicated design shots await Nano Banana quota reset.
 */
export const DESIGN_MEDIA_BY_ID = {
  10: {
    src: design10Img,
    alt: 'Representative craft imagery: classic vermilion-red Banarasi silk saree folded with broad gold zari lotus border and tassels',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  11: {
    src: design11Img,
    alt: 'Representative craft imagery: deep forest-green Katan silk Banarasi saree woven with running antique gold jangla floral creepers',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  12: {
    src: design12Img,
    alt: 'Representative craft imagery: maroon pure silk Kadwa Floral Butidar Banarasi saree with spaced interlocked gold motifs and clean selvedge fold',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  13: {
    src: design13Img,
    alt: 'Representative craft imagery: sapphire-indigo Tanchoi satin-ground Banarasi silk brocade displaying dusty gold and wine paisley weaves',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  14: {
    src: design14Img,
    alt: 'Representative craft imagery: translucent champagne-ivory Kora silk organza Banarasi saree with metallic temple border weave',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  27: {
    src: design27Img,
    alt: 'Representative craft imagery: fluid rust-terracotta Khaddi Georgette Banarasi saree rippled with woven silver-gold zari bands',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  // Lucknow Chikankari designs
  15: {
    src: catChikankariImg,
    alt: 'Representative craft imagery: delicate white-on-ivory Lucknow chikankari shadow-work and jaali needlework study',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  16: {
    src: brassTerracottaImg,
    alt: 'Representative craft imagery: hand-embroidered ivory Lucknow chikankari floral muslin fabric detail',
    objectPosition: '16% 78%',
    isRepresentative: true,
  },
  17: {
    src: consumerCraftImg,
    alt: 'Representative craft imagery: natural handloom textile folds from regional heritage weave clusters',
    objectPosition: '62% 65%',
    isRepresentative: true,
  },
  // Moradabad Brassware designs
  18: {
    src: catMoradabadImg,
    alt: 'Representative craft imagery: hand-engraved Moradabad nakshi brass aftaba pitcher and bowl in daylight',
    objectPosition: '35% 42%',
    isRepresentative: true,
  },
  19: {
    src: brassTerracottaImg,
    alt: 'Representative craft imagery: hand-engraved Moradabad brass craft vessel study',
    objectPosition: '46% 42%',
    isRepresentative: true,
  },
  20: {
    src: catMoradabadImg,
    alt: 'Representative craft imagery: finely chiselled Moradabad brassware tabletop vessel composition',
    objectPosition: '68% 66%',
    isRepresentative: true,
  },
  33: {
    src: brassTerracottaImg,
    alt: 'Representative craft imagery: spun and hand-chiselled Moradabad ceremonial brassware urn',
    objectPosition: '54% 48%',
    isRepresentative: true,
  },
  // Khurja Pottery designs
  21: {
    src: catKhurjaImg,
    alt: 'Representative craft imagery: hand-painted Mughal cobalt-blue and turquoise glazed Khurja stoneware pottery',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  22: {
    src: woodPotteryImg,
    alt: 'Representative craft imagery: wheel-thrown glazed Khurja heritage earthenware pottery vessels',
    objectPosition: '74% 38%',
    isRepresentative: true,
  },
  // Bhadohi Carpet designs
  23: {
    src: catBhadohiImg,
    alt: 'Representative craft imagery: hand-knotted wool Persian medallion Bhadohi carpet in terracotta, ivory, and forest tones',
    objectPosition: '58% 45%',
    isRepresentative: true,
  },
  24: {
    src: catBhadohiImg,
    alt: 'Representative craft imagery: woven floral border and hand-knotted Bhadohi carpet fringe weave detail',
    objectPosition: '38% 72%',
    isRepresentative: true,
  },
  31: {
    src: catBhadohiImg,
    alt: 'Representative craft imagery: vertical-loom hand-knotted Bhadohi medallion wool carpet draped on teak',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  // Saharanpur Wood Carving designs
  25: {
    src: catSaharanpurImg,
    alt: 'Representative craft imagery: seasoned Indian rosewood (sheesham) vine-carved Saharanpur architectural relief work',
    objectPosition: 'center center',
    isRepresentative: true,
  },
  26: {
    src: woodPotteryImg,
    alt: 'Representative craft imagery: hand-carved botanical timber block relief and joinery grain detail',
    objectPosition: '28% 52%',
    isRepresentative: true,
  },
  // Kannauj Attar design
  32: {
    src: catKannaujImg,
    alt: 'Representative craft imagery: small-batch Kannauj botanical perfume flacons, Damascus rose petals, and copper deg vessel',
    objectPosition: 'center center',
    isRepresentative: true,
  },
}

const NEUTRAL_FALLBACK_ENTRY = {
  src: NEUTRAL_HERITAGE_SVG,
  alt: 'Representative craft imagery: Uttar Pradesh regional craft heritage motif',
  objectPosition: 'center center',
  isRepresentative: true,
}

function resolveCategoryByKeyword(combinedText) {
  if (
    combinedText.includes('attar') ||
    combinedText.includes('perfume') ||
    combinedText.includes('kannauj') ||
    combinedText.includes('ittar') ||
    combinedText.includes('itr') ||
    combinedText.includes('ruh')
  ) {
    return CATEGORY_MEDIA_BY_CRAFT['kannauj attar']
  }

  if (
    combinedText.includes('carpet') ||
    combinedText.includes('rug') ||
    combinedText.includes('dhurrie') ||
    combinedText.includes('durrie') ||
    combinedText.includes('bhadohi')
  ) {
    return CATEGORY_MEDIA_BY_CRAFT['bhadohi carpet']
  }

  if (
    combinedText.includes('brass') ||
    combinedText.includes('peetal') ||
    combinedText.includes('pital') ||
    combinedText.includes('aftaba') ||
    combinedText.includes('meenakari') ||
    combinedText.includes('lantern') ||
    combinedText.includes('thali') ||
    combinedText.includes('moradabad')
  ) {
    return CATEGORY_MEDIA_BY_CRAFT['moradabad brassware']
  }

  if (
    combinedText.includes('pottery') ||
    combinedText.includes('ceramic') ||
    combinedText.includes('clay') ||
    combinedText.includes('teapot') ||
    combinedText.includes('vase') ||
    combinedText.includes('khurja')
  ) {
    return CATEGORY_MEDIA_BY_CRAFT['khurja pottery']
  }

  if (
    combinedText.includes('wood') ||
    combinedText.includes('carv') ||
    combinedText.includes('timber') ||
    combinedText.includes('sheesham') ||
    combinedText.includes('jharokha') ||
    combinedText.includes('saharanpur')
  ) {
    return CATEGORY_MEDIA_BY_CRAFT['saharanpur wood carving']
  }

  if (
    combinedText.includes('chikan') ||
    combinedText.includes('lucknow') ||
    combinedText.includes('mulmul') ||
    combinedText.includes('tepchi') ||
    combinedText.includes('bakhiya') ||
    combinedText.includes('mukaish')
  ) {
    return CATEGORY_MEDIA_BY_CRAFT['lucknow chikankari']
  }

  if (
    combinedText.includes('banarasi') ||
    combinedText.includes('varanasi') ||
    combinedText.includes('saree') ||
    combinedText.includes('sari')
  ) {
    return CATEGORY_MEDIA_BY_CRAFT['banarasi saree']
  }

  return null
}

function resolveDesignByKeyword(titleText, combinedText) {
  if (titleText.includes('katan') || titleText.includes('jangla')) {
    return DESIGN_MEDIA_BY_ID[11]
  }
  if (titleText.includes('kadwa') || titleText.includes('butidar')) {
    return DESIGN_MEDIA_BY_ID[12]
  }
  if (titleText.includes('tanchoi')) {
    return DESIGN_MEDIA_BY_ID[13]
  }
  if (titleText.includes('kora') || titleText.includes('organza')) {
    return DESIGN_MEDIA_BY_ID[14]
  }
  if (titleText.includes('khaddi') || titleText.includes('georgette')) {
    return DESIGN_MEDIA_BY_ID[27]
  }
  if (titleText.includes('kurta') || titleText.includes('mulmul')) {
    return DESIGN_MEDIA_BY_ID[15]
  }
  if (titleText.includes('tepchi') || titleText.includes('bakhiya')) {
    return DESIGN_MEDIA_BY_ID[16]
  }
  if (titleText.includes('mukaish') || titleText.includes('dupatta')) {
    return DESIGN_MEDIA_BY_ID[17]
  }
  if (titleText.includes('lantern') || titleText.includes('jaali')) {
    return DESIGN_MEDIA_BY_ID[19]
  }
  if (titleText.includes('thali') || titleText.includes('meenakari')) {
    return DESIGN_MEDIA_BY_ID[20]
  }
  if (titleText.includes('aftaba')) {
    return DESIGN_MEDIA_BY_ID[18]
  }
  if (titleText.includes('dhurrie') || titleText.includes('durrie')) {
    return DESIGN_MEDIA_BY_ID[24]
  }
  if (titleText.includes('vase')) {
    return DESIGN_MEDIA_BY_ID[22]
  }
  if (titleText.includes('teapot')) {
    return DESIGN_MEDIA_BY_ID[21]
  }
  if (titleText.includes('jewellery') || titleText.includes('box')) {
    return DESIGN_MEDIA_BY_ID[26]
  }
  if (titleText.includes('jharokha') || titleText.includes('sheesham')) {
    return DESIGN_MEDIA_BY_ID[25]
  }
  if (combinedText.includes('banarasi')) {
    return DESIGN_MEDIA_BY_ID[10]
  }
  return null
}

/**
 * Deterministically resolve representative craft media strictly in priority order:
 *   1. Explicit category mode -> CATEGORY_MEDIA_BY_CRAFT (7 distinct /crafts images)
 *   2. Exact design_id -> DESIGN_MEDIA_BY_ID
 *   3. Design-title keyword match -> specific craft motif photo
 *   4. Category-level craft match -> CATEGORY_MEDIA_BY_CRAFT
 *   5. Neutral heritage SVG fallback only for completely unknown categories
 * (Callers check real backend offer/design image_url first before calling this helper.)
 */
export function getEditorialCraftContextMedia(design, optionsOrIndex) {
  const mode =
    optionsOrIndex &&
    typeof optionsOrIndex === 'object' &&
    optionsOrIndex.mode === 'category'
      ? 'category'
      : 'design'

  const rawCategory = String(design?.craft_category || design?.craft || '').trim()
  const rawTitle = String(
    design?.design_title || design?.title || design?.craft_name || '',
  ).trim()
  const rawDistrict = String(design?.district || '').trim()
  const normalizedCategory = rawCategory.toLowerCase()
  const lowerTitle = rawTitle.toLowerCase()
  const combined = `${normalizedCategory} ${lowerTitle} ${rawDistrict.toLowerCase()}`

  if (mode === 'category') {
    if (normalizedCategory && CATEGORY_MEDIA_BY_CRAFT[normalizedCategory]) {
      return CATEGORY_MEDIA_BY_CRAFT[normalizedCategory]
    }
    return resolveCategoryByKeyword(combined) || NEUTRAL_FALLBACK_ENTRY
  }

  const numericDesignId = Number(design?.design_id)
  if (Number.isInteger(numericDesignId) && DESIGN_MEDIA_BY_ID[numericDesignId]) {
    return DESIGN_MEDIA_BY_ID[numericDesignId]
  }

  const keywordDesignMatch = resolveDesignByKeyword(lowerTitle, combined)
  if (keywordDesignMatch) {
    return keywordDesignMatch
  }

  if (normalizedCategory && CATEGORY_MEDIA_BY_CRAFT[normalizedCategory]) {
    return CATEGORY_MEDIA_BY_CRAFT[normalizedCategory]
  }

  return resolveCategoryByKeyword(combined) || NEUTRAL_FALLBACK_ENTRY
}

export { heroCraftImg }
