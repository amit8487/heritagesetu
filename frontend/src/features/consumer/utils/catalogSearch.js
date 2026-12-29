/**
 * Pure deterministic normalization and Uttar Pradesh ODOP synonym matching
 * over real GET /designs records. Never fabricates catalog items.
 */

const SEARCH_STOPWORDS = new Set([
  'a',
  'an',
  'and',
  'by',
  'for',
  'from',
  'in',
  'of',
  'on',
  'or',
  'the',
  'to',
  'with',
])

/**
 * Curated query-token -> related ODOP craft search terms.
 * Symmetric across craft forms while keeping "sari" scoped away from plain
 * "silk" so sari queries prioritize saree/Banarasi weaves rather than silk-blend rugs.
 */
const SYNONYM_EXPANSIONS = {
  // Banarasi Saree / Weaves
  sari: [
    'sari',
    'saree',
    'sarees',
    'saris',
    'banarasi',
    'banaras',
    'silk brocade',
    'brocade',
    'katan',
    'kora',
    'organza',
    'georgette',
    'tanchoi',
    'kadwa',
    'jangla',
    'khaddi',
  ],
  saris: [
    'sari',
    'saree',
    'sarees',
    'saris',
    'banarasi',
    'banaras',
    'silk brocade',
    'brocade',
    'katan',
    'kora',
    'organza',
    'georgette',
    'tanchoi',
    'kadwa',
    'jangla',
    'khaddi',
  ],
  saree: [
    'saree',
    'sarees',
    'sari',
    'saris',
    'banarasi',
    'banaras',
    'silk brocade',
    'brocade',
    'katan',
    'kora',
    'organza',
    'georgette',
    'tanchoi',
    'kadwa',
    'jangla',
    'khaddi',
  ],
  sarees: [
    'sarees',
    'saree',
    'sari',
    'saris',
    'banarasi',
    'banaras',
    'silk brocade',
    'brocade',
    'katan',
    'kora',
    'organza',
    'georgette',
    'tanchoi',
    'kadwa',
    'jangla',
    'khaddi',
  ],
  banarasi: [
    'banarasi',
    'banaras',
    'varanasi',
    'saree',
    'sarees',
    'sari',
    'silk',
    'brocade',
    'katan',
    'kora',
    'organza',
    'georgette',
    'tanchoi',
    'kadwa',
    'jangla',
    'khaddi',
    'zari',
  ],
  banaras: [
    'banarasi',
    'banaras',
    'varanasi',
    'saree',
    'sarees',
    'sari',
    'silk',
    'brocade',
    'katan',
    'kora',
    'organza',
    'georgette',
  ],
  silk: [
    'silk',
    'banarasi',
    'saree',
    'sarees',
    'sari',
    'brocade',
    'katan',
    'kora',
    'organza',
    'georgette',
    'tanchoi',
    'mulberry',
  ],
  brocade: [
    'brocade',
    'banarasi',
    'saree',
    'sarees',
    'sari',
    'silk',
    'katan',
    'kadwa',
    'tanchoi',
    'zari',
  ],
  katan: [
    'katan',
    'banarasi',
    'saree',
    'sarees',
    'sari',
    'silk',
    'brocade',
    'kora',
    'organza',
    'georgette',
  ],
  kora: [
    'kora',
    'banarasi',
    'saree',
    'sarees',
    'sari',
    'silk',
    'brocade',
    'katan',
    'organza',
    'georgette',
  ],
  organza: [
    'organza',
    'banarasi',
    'saree',
    'sarees',
    'sari',
    'silk',
    'brocade',
    'katan',
    'kora',
    'georgette',
  ],
  georgette: [
    'georgette',
    'banarasi',
    'saree',
    'sarees',
    'sari',
    'silk',
    'brocade',
    'katan',
    'kora',
    'organza',
    'khaddi',
  ],

  // Kannauj Attar / Perfume
  perfume: [
    'perfume',
    'perfumery',
    'fragrance',
    'fragrances',
    'scent',
    'scents',
    'attar',
    'ittar',
    'ittr',
    'itr',
    'kannauj',
  ],
  perfumery: [
    'perfume',
    'perfumery',
    'fragrance',
    'scent',
    'attar',
    'ittar',
    'ittr',
    'itr',
    'kannauj',
  ],
  fragrance: [
    'fragrance',
    'fragrances',
    'perfume',
    'scent',
    'attar',
    'ittar',
    'ittr',
    'itr',
    'kannauj',
  ],
  fragrances: [
    'fragrances',
    'fragrance',
    'perfume',
    'scent',
    'attar',
    'ittar',
    'ittr',
    'itr',
    'kannauj',
  ],
  scent: [
    'scent',
    'scents',
    'perfume',
    'fragrance',
    'attar',
    'ittar',
    'ittr',
    'itr',
    'kannauj',
  ],
  scents: [
    'scents',
    'scent',
    'perfume',
    'fragrance',
    'attar',
    'ittar',
    'ittr',
    'itr',
    'kannauj',
  ],
  attar: [
    'attar',
    'ittar',
    'ittr',
    'itr',
    'perfume',
    'fragrance',
    'scent',
    'kannauj',
  ],
  ittar: [
    'ittar',
    'attar',
    'ittr',
    'itr',
    'perfume',
    'fragrance',
    'scent',
    'kannauj',
  ],
  ittr: [
    'ittr',
    'ittar',
    'attar',
    'itr',
    'perfume',
    'fragrance',
    'scent',
    'kannauj',
  ],
  itr: [
    'itr',
    'attar',
    'ittar',
    'ittr',
    'perfume',
    'fragrance',
    'scent',
    'kannauj',
  ],
  kannauj: ['kannauj', 'attar', 'ittar', 'itr', 'perfume', 'fragrance', 'scent'],

  // Bhadohi Carpet / Rugs
  carpet: ['carpet', 'carpets', 'rug', 'rugs', 'dhurrie', 'durrie', 'bhadohi'],
  carpets: ['carpets', 'carpet', 'rug', 'rugs', 'dhurrie', 'durrie', 'bhadohi'],
  rug: ['rug', 'rugs', 'carpet', 'carpets', 'dhurrie', 'durrie', 'bhadohi'],
  rugs: ['rugs', 'rug', 'carpet', 'carpets', 'dhurrie', 'durrie', 'bhadohi'],
  dhurrie: [
    'dhurrie',
    'dhurries',
    'durrie',
    'carpet',
    'rug',
    'rugs',
    'bhadohi',
  ],
  dhurries: [
    'dhurries',
    'dhurrie',
    'durrie',
    'carpet',
    'rug',
    'rugs',
    'bhadohi',
  ],
  durrie: ['durrie', 'dhurrie', 'carpet', 'rug', 'rugs', 'bhadohi'],
  durries: ['durrie', 'dhurrie', 'carpet', 'rug', 'rugs', 'bhadohi'],
  bhadohi: ['bhadohi', 'carpet', 'carpets', 'rug', 'rugs', 'dhurrie', 'durrie'],

  // Moradabad Brassware
  brass: [
    'brass',
    'brassware',
    'peetal',
    'pital',
    'metalware',
    'metal craft',
    'moradabad',
  ],
  brassware: [
    'brassware',
    'brass',
    'peetal',
    'pital',
    'metalware',
    'metal craft',
    'moradabad',
  ],
  peetal: [
    'peetal',
    'pital',
    'brass',
    'brassware',
    'metalware',
    'moradabad',
  ],
  pital: [
    'pital',
    'peetal',
    'brass',
    'brassware',
    'metalware',
    'moradabad',
  ],
  metalware: [
    'metalware',
    'metal craft',
    'brass',
    'brassware',
    'peetal',
    'pital',
    'moradabad',
  ],
  metalcraft: [
    'metal craft',
    'metalware',
    'brass',
    'brassware',
    'peetal',
    'pital',
    'moradabad',
  ],
  moradabad: [
    'moradabad',
    'brass',
    'brassware',
    'peetal',
    'pital',
    'metalware',
  ],

  // Lucknow Chikankari / Embroidery
  embroidery: [
    'embroidery',
    'embroidered',
    'needlework',
    'chikan',
    'chikankari',
    'lucknow',
  ],
  embroidered: [
    'embroidered',
    'embroidery',
    'needlework',
    'chikan',
    'chikankari',
    'lucknow',
  ],
  chikan: [
    'chikan',
    'chikankari',
    'embroidery',
    'embroidered',
    'needlework',
    'lucknow',
  ],
  chikankari: [
    'chikankari',
    'chikan',
    'embroidery',
    'embroidered',
    'needlework',
    'lucknow',
  ],
  lucknow: ['lucknow', 'chikankari', 'chikan', 'embroidery', 'embroidered'],

  // Khurja Pottery / Ceramics
  pottery: [
    'pottery',
    'ceramic',
    'ceramics',
    'clay',
    'clayware',
    'stoneware',
    'khurja',
  ],
  ceramic: [
    'ceramic',
    'ceramics',
    'pottery',
    'clay',
    'clayware',
    'stoneware',
    'khurja',
  ],
  ceramics: [
    'ceramics',
    'ceramic',
    'pottery',
    'clay',
    'clayware',
    'stoneware',
    'khurja',
  ],
  clay: ['clay', 'clayware', 'pottery', 'ceramic', 'ceramics', 'stoneware', 'khurja'],
  khurja: ['khurja', 'pottery', 'ceramic', 'ceramics', 'clay', 'stoneware'],

  // Saharanpur Wood Carving
  wood: [
    'wood',
    'woodcarving',
    'wood carving',
    'woodcraft',
    'carving',
    'carved',
    'sheesham',
    'rosewood',
    'saharanpur',
  ],
  woodcarving: [
    'woodcarving',
    'wood carving',
    'woodcraft',
    'wood',
    'carving',
    'carved',
    'sheesham',
    'rosewood',
    'saharanpur',
  ],
  woodcraft: [
    'woodcraft',
    'woodcarving',
    'wood carving',
    'wood',
    'carving',
    'carved',
    'sheesham',
    'rosewood',
    'saharanpur',
  ],
  carving: [
    'carving',
    'carved',
    'woodcarving',
    'wood carving',
    'woodcraft',
    'wood',
    'sheesham',
    'rosewood',
    'saharanpur',
  ],
  carved: [
    'carved',
    'carving',
    'woodcarving',
    'wood carving',
    'wood',
    'sheesham',
    'saharanpur',
  ],
  sheesham: [
    'sheesham',
    'rosewood',
    'wood',
    'woodcarving',
    'wood carving',
    'carving',
    'saharanpur',
  ],
  saharanpur: [
    'saharanpur',
    'wood',
    'woodcarving',
    'wood carving',
    'carving',
    'sheesham',
  ],
}

export function normalizeSearchText(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[-_/.,:;'"!?()&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function tokenizeSearchQuery(query) {
  const normalized = normalizeSearchText(query)
  if (!normalized) return []
  const rawTokens = normalized.split(' ').filter(Boolean)
  const meaningfulTokens = rawTokens.filter(
    (token) => !SEARCH_STOPWORDS.has(token),
  )
  return meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens
}

function getFieldTokens(normalizedText) {
  if (!normalizedText) return []
  return normalizedText.split(' ').filter(Boolean)
}

function matchesTermInField(normalizedText, fieldTokens, term, { allowPrefix = false } = {}) {
  if (!normalizedText || !term) return false

  if (term.includes(' ')) {
    const padded = ` ${normalizedText} `
    return padded.includes(` ${term} `)
  }

  for (const fieldToken of fieldTokens) {
    if (fieldToken === term) return true
    if (allowPrefix && term.length >= 3 && fieldToken.startsWith(term)) {
      return true
    }
    if (!allowPrefix && term.length >= 4 && fieldToken.startsWith(term)) {
      return true
    }
  }

  return false
}

function scoreFieldForToken(normalizedField, rawToken, synonyms, baseWeight, synonymWeight) {
  if (!normalizedField) return 0
  const fieldTokens = getFieldTokens(normalizedField)

  if (
    matchesTermInField(normalizedField, fieldTokens, rawToken, {
      allowPrefix: true,
    })
  ) {
    return baseWeight
  }

  for (const synonym of synonyms) {
    if (synonym === rawToken) continue
    if (matchesTermInField(normalizedField, fieldTokens, synonym)) {
      return synonymWeight
    }
  }

  return 0
}

/**
 * Score a real craft design record against a normalized user query.
 * Every meaningful query token must match across at least one design field
 * (directly or via curated UP ODOP synonym expansion).
 * Returns 0 when not matched, or a positive numeric relevance score when matched.
 */
export function scoreDesignSearchMatch(design, query) {
  const tokens = tokenizeSearchQuery(query)
  if (tokens.length === 0) return 1

  const titleText = normalizeSearchText(
    design?.design_title || design?.craft_name || '',
  )
  const craftNameText = normalizeSearchText(design?.craft_name || '')
  const categoryText = normalizeSearchText(design?.craft_category || '')
  const districtText = normalizeSearchText(design?.district || '')
  const descriptionText = normalizeSearchText(design?.description || '')
  const combinedText = [
    titleText,
    craftNameText,
    categoryText,
    districtText,
    descriptionText,
  ]
    .filter(Boolean)
    .join(' ')

  let totalScore = 0
  const normalizedQuery = normalizeSearchText(query)

  if (
    normalizedQuery &&
    (titleText.includes(normalizedQuery) ||
      categoryText.includes(normalizedQuery) ||
      districtText.includes(normalizedQuery))
  ) {
    totalScore += 140
  }

  for (const token of tokens) {
    const synonyms = SYNONYM_EXPANSIONS[token] || [token]

    const titleScore = Math.max(
      scoreFieldForToken(titleText, token, synonyms, 100, 35),
      scoreFieldForToken(craftNameText, token, synonyms, 95, 32),
    )
    const categoryScore = scoreFieldForToken(
      categoryText,
      token,
      synonyms,
      85,
      30,
    )
    const districtScore = scoreFieldForToken(
      districtText,
      token,
      synonyms,
      75,
      25,
    )
    const descriptionScore = scoreFieldForToken(
      descriptionText,
      token,
      synonyms,
      20,
      8,
    )

    const tokenBest = Math.max(
      titleScore,
      categoryScore,
      districtScore,
      descriptionScore,
    )

    if (tokenBest === 0) {
      return 0
    }

    totalScore +=
      titleScore + categoryScore + districtScore + descriptionScore
  }

  if (combinedText.includes(normalizedQuery)) {
    totalScore += 15
  }

  return totalScore
}

/**
 * Filter and relevance-sort real craft designs by search query and optional district.
 */
export function filterDesignsBySearch(designs, { query = '', district = '' } = {}) {
  if (!Array.isArray(designs)) return []

  const normalizedDistrict = normalizeSearchText(district)
  const hasQuery = Boolean(normalizeSearchText(query))

  const matched = []
  for (let index = 0; index < designs.length; index += 1) {
    const design = designs[index]
    if (!design) continue

    if (normalizedDistrict) {
      const itemDistrict = normalizeSearchText(design.district)
      if (itemDistrict !== normalizedDistrict) continue
    }

    if (!hasQuery) {
      matched.push({ design, score: 1, index })
      continue
    }

    const score = scoreDesignSearchMatch(design, query)
    if (score > 0) {
      matched.push({ design, score, index })
    }
  }

  if (!hasQuery) {
    return matched.map((entry) => entry.design)
  }

  return matched
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.design)
}

/**
 * Filter grouped ODOP categories cleanly using the same normalization & synonyms.
 */
export function filterCategoriesBySearch(
  categories,
  { query = '', district = '', getExtraText } = {},
) {
  if (!Array.isArray(categories)) return []

  const normalizedDistrict = normalizeSearchText(district)
  const tokens = tokenizeSearchQuery(query)

  return categories.filter((category) => {
    if (!category) return false

    if (normalizedDistrict) {
      const hasDistrict =
        Array.isArray(category.districts) &&
        category.districts.some(
          (entry) => normalizeSearchText(entry) === normalizedDistrict,
        )
      if (!hasDistrict) return false
    }

    if (tokens.length === 0) return true

    const craftText = normalizeSearchText(category.craft || '')
    const districtLabel = normalizeSearchText(category.districtLabel || '')
    const extraText = normalizeSearchText(
      typeof getExtraText === 'function' ? getExtraText(category) : '',
    )
    const designsText = normalizeSearchText(
      Array.isArray(category.designs)
        ? category.designs
            .map(
              (design) =>
                `${design?.design_title || design?.craft_name || ''} ${design?.description || ''}`,
            )
            .join(' ')
        : '',
    )

    return tokens.every((token) => {
      const synonyms = SYNONYM_EXPANSIONS[token] || [token]
      return (
        scoreFieldForToken(craftText, token, synonyms, 100, 30) > 0 ||
        scoreFieldForToken(districtLabel, token, synonyms, 80, 25) > 0 ||
        scoreFieldForToken(designsText, token, synonyms, 60, 20) > 0 ||
        scoreFieldForToken(extraText, token, synonyms, 20, 8) > 0
      )
    })
  })
}
