import { apiClient, ApiError } from '../../../services/apiClient.js'
import { filterDesignsBySearch } from '../utils/catalogSearch.js'
import { toCraftSlug } from '../utils/craftSlug.js'

const KNOWN_ODOP_CRAFT_CATEGORIES = [
  'Banarasi Saree',
  'Kannauj Attar',
  'Lucknow Chikankari',
  'Moradabad Brassware',
  'Khurja Pottery',
  'Bhadohi Carpet',
  'Saharanpur Wood Carving',
]

/**
 * Derive structured ODOP category and specific design title cleanly from real
 * backend payloads. Uses explicit category/title fields if present, otherwise
 * splits standardized delimiters ("Category — Design") or matches canonical UP
 * craft category names inside craft_name without inventing unreturned facts.
 */
export function deriveCraftHierarchy(rawItem) {
  const explicitCategory =
    typeof rawItem?.craft === 'string' && rawItem.craft.trim()
      ? rawItem.craft.trim()
      : typeof rawItem?.craft_category === 'string' &&
          rawItem.craft_category.trim()
        ? rawItem.craft_category.trim()
        : ''

  const craftName =
    typeof rawItem?.craft_name === 'string' ? rawItem.craft_name.trim() : ''

  const explicitTitle =
    typeof rawItem?.design_name === 'string' && rawItem.design_name.trim()
      ? rawItem.design_name.trim()
      : typeof rawItem?.title === 'string' && rawItem.title.trim()
        ? rawItem.title.trim()
        : ''

  if (explicitCategory) {
    return {
      craft_category: explicitCategory,
      design_title: explicitTitle || craftName,
    }
  }

  for (const separator of [' — ', ' - ', ': ']) {
    const splitIndex = craftName.indexOf(separator)
    if (splitIndex > 0) {
      const categoryPart = craftName.slice(0, splitIndex).trim()
      const designPart = craftName.slice(splitIndex + separator.length).trim()
      if (categoryPart && designPart) {
        return {
          craft_category: categoryPart,
          design_title: designPart,
        }
      }
    }
  }

  const lowerName = craftName.toLowerCase()
  for (const knownCategory of KNOWN_ODOP_CRAFT_CATEGORIES) {
    if (lowerName.includes(knownCategory.toLowerCase())) {
      return {
        craft_category: knownCategory,
        design_title: craftName,
      }
    }
  }

  return {
    craft_category: craftName,
    design_title: craftName,
  }
}

function parseProvenancePublicId(provenanceUrl, explicitPublicId) {
  if (typeof explicitPublicId === 'string' && explicitPublicId.trim()) {
    return explicitPublicId.trim()
  }
  if (typeof provenanceUrl !== 'string') return null
  const match = provenanceUrl.trim().match(/^\/?verify\/([^/?#]+)/i)
  return match?.[1] ? decodeURIComponent(match[1]) : null
}

function buildProvenanceRoute(provenanceUrl, explicitPublicId) {
  const publicId = parseProvenancePublicId(provenanceUrl, explicitPublicId)
  if (publicId) {
    return `/verify/${encodeURIComponent(publicId)}`
  }
  if (
    typeof provenanceUrl === 'string' &&
    provenanceUrl.trim().startsWith('/verify/')
  ) {
    return provenanceUrl.trim()
  }
  return null
}

function normalizeCraftDesign(item) {
  if (
    !item ||
    typeof item !== 'object' ||
    item.design_id === undefined ||
    item.design_id === null ||
    typeof item.craft_name !== 'string' ||
    !item.craft_name.trim()
  ) {
    return null
  }

  const hierarchy = deriveCraftHierarchy(item)

  return {
    design_id: item.design_id,
    craft_name: item.craft_name.trim(),
    craft_category: hierarchy.craft_category,
    design_title: hierarchy.design_title,
    district: typeof item.district === 'string' ? item.district.trim() : '',
    description:
      typeof item.description === 'string' ? item.description.trim() : '',
    image_url:
      typeof item.image_url === 'string' && item.image_url.trim()
        ? item.image_url.trim()
        : null,
  }
}

function normalizeSourceReferences(refs) {
  if (!Array.isArray(refs)) return []
  return refs
    .filter(
      (ref) =>
        ref &&
        typeof ref === 'object' &&
        typeof ref.url === 'string' &&
        ref.url.trim(),
    )
    .map((ref) => ({
      title:
        typeof ref.title === 'string' && ref.title.trim()
          ? ref.title.trim()
          : ref.url.trim(),
      url: ref.url.trim(),
    }))
}

function normalizeOptionalString(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function normalizeOfferSummary(item) {
  if (
    !item ||
    typeof item !== 'object' ||
    item.offer_id === undefined ||
    item.offer_id === null
  ) {
    return null
  }

  const provenanceUrl =
    typeof item.provenance_url === 'string' ? item.provenance_url.trim() : ''
  const provenancePublicId = parseProvenancePublicId(
    provenanceUrl,
    item.public_provenance_id,
  )

  return {
    offer_id: item.offer_id,
    artisan_name:
      typeof item.artisan_name === 'string' && item.artisan_name.trim()
        ? item.artisan_name.trim()
        : 'Listed Artisan',
    artisan_public_id: normalizeOptionalString(item.artisan_public_id),
    district: normalizeOptionalString(item.district),
    title: normalizeOptionalString(item.title),
    material: normalizeOptionalString(item.material),
    price_inr:
      typeof item.price_inr === 'number' && Number.isFinite(item.price_inr)
        ? item.price_inr
        : null,
    stock:
      typeof item.stock === 'number' && Number.isFinite(item.stock)
        ? item.stock
        : null,
    seller_status:
      typeof item.seller_status === 'string' && item.seller_status.trim()
        ? item.seller_status.trim().toLowerCase()
        : 'pending',
    product_evidence_status:
      typeof item.product_evidence_status === 'string' &&
      item.product_evidence_status.trim()
        ? item.product_evidence_status.trim().toLowerCase()
        : 'pending',
    evidence_summary: normalizeOptionalString(item.evidence_summary),
    manufacturing_date: normalizeOptionalString(item.manufacturing_date),
    created_at: normalizeOptionalString(item.created_at),
    updated_at: normalizeOptionalString(item.updated_at),
    provenance_public_id: provenancePublicId,
    provenance_url: buildProvenanceRoute(
      provenanceUrl,
      item.public_provenance_id,
    ),
  }
}

/**
 * Fetch public craft design summaries from GET /designs.
 * Strictly validates that the backend returns a JSON array so malformed
 * or unexpected payloads trigger an error state instead of an empty catalog.
 */
export async function fetchCraftDesigns({ signal, district, craft } = {}) {
  const data = await apiClient.get('/designs', {
    token: null,
    params: {
      district: district || undefined,
      craft: craft || undefined,
    },
    signal,
  })

  if (!Array.isArray(data)) {
    throw new ApiError({
      message: 'Unable to load crafts. Please try again.',
      status: 502,
      code: 'SERVER_ERROR',
      details: data,
    })
  }

  return data.map(normalizeCraftDesign).filter(Boolean)
}

/**
 * Fetch full cultural context and source citations for a single craft design
 * from GET /designs/{design_id}.
 */
export async function fetchCraftDesignById(designId, { signal } = {}) {
  const idString = String(designId ?? '').trim()
  if (!/^\d+$/.test(idString) || Number(idString) <= 0) {
    throw new ApiError({
      message: 'Craft design not found.',
      status: 404,
      code: 'NOT_FOUND',
    })
  }

  const data = await apiClient.get(`/designs/${encodeURIComponent(idString)}`, {
    token: null,
    signal,
  })

  const normalized = normalizeCraftDesign(data)
  if (!normalized) {
    throw new ApiError({
      message: 'Unable to load craft design details. Please try again.',
      status: 502,
      code: 'SERVER_ERROR',
      details: data,
    })
  }

  return {
    ...normalized,
    cultural_story:
      typeof data.cultural_story === 'string' ? data.cultural_story.trim() : '',
    source_references: normalizeSourceReferences(data.source_references),
  }
}

/**
 * Fetch approved sellers' offers for a craft design from
 * GET /designs/{design_id}/offers?min_price_inr=...&max_price_inr=...
 */
export async function fetchDesignOffers(
  designId,
  { minPrice, maxPrice, signal } = {},
) {
  const idString = String(designId ?? '').trim()
  if (!/^\d+$/.test(idString) || Number(idString) <= 0) {
    throw new ApiError({
      message: 'Craft design not found.',
      status: 404,
      code: 'NOT_FOUND',
    })
  }

  const hasMin = minPrice !== undefined && minPrice !== null && minPrice !== ''
  const hasMax = maxPrice !== undefined && maxPrice !== null && maxPrice !== ''

  const data = await apiClient.get(
    `/designs/${encodeURIComponent(idString)}/offers`,
    {
      token: null,
      params: {
        min_price_inr: hasMin ? Number(minPrice) : undefined,
        max_price_inr: hasMax ? Number(maxPrice) : undefined,
      },
      signal,
    },
  )

  if (!data || typeof data !== 'object' || !Array.isArray(data.offers)) {
    throw new ApiError({
      message: 'Unable to load artisan offers. Please try again.',
      status: 502,
      code: 'SERVER_ERROR',
      details: data,
    })
  }

  return {
    design_id: data.design_id ?? Number(idString),
    craft_name:
      typeof data.craft_name === 'string' ? data.craft_name.trim() : '',
    offers: data.offers.map(normalizeOfferSummary).filter(Boolean),
  }
}

/**
 * Fetch a single public offer detail from GET /offers/{offer_id}.
 */
export async function fetchOfferPublicDetail(offerId, { signal } = {}) {
  const idString = String(offerId ?? '').trim()
  if (!/^\d+$/.test(idString) || Number(idString) <= 0) {
    throw new ApiError({
      message: 'Offer not found.',
      status: 404,
      code: 'NOT_FOUND',
    })
  }

  const data = await apiClient.get(`/offers/${encodeURIComponent(idString)}`, {
    token: null,
    signal,
  })

  const normalized = normalizeOfferSummary(data)
  if (!normalized) {
    throw new ApiError({
      message: 'Unable to load offer detail. Please try again.',
      status: 502,
      code: 'SERVER_ERROR',
      details: data,
    })
  }

  const craftName =
    typeof data.craft_name === 'string' ? data.craft_name.trim() : ''
  const hierarchy = deriveCraftHierarchy({
    craft: data.craft,
    craft_category: data.craft_category,
    craft_name: craftName,
    design_name: data.design_name,
    title: data.design_title,
  })

  return {
    ...normalized,
    design_id: data.design_id ?? null,
    craft_name: craftName,
    craft_category: hierarchy.craft_category,
    design_title: hierarchy.design_title,
    image_url:
      typeof data.image_url === 'string' && data.image_url.trim()
        ? data.image_url.trim()
        : null,
  }
}

export const fetchOfferById = fetchOfferPublicDetail

/**
 * Fetch a public artisan profile by UUID4 from GET /artisans/{artisan_public_id}.
 */
export async function fetchArtisanPublicProfile(
  artisanPublicId,
  { signal } = {},
) {
  const idString = String(artisanPublicId ?? '').trim()
  if (!idString) {
    throw new ApiError({
      message: 'Artisan profile not found.',
      status: 404,
      code: 'NOT_FOUND',
    })
  }

  const data = await apiClient.get(
    `/artisans/${encodeURIComponent(idString)}`,
    {
      token: null,
      signal,
    },
  )

  if (!data || typeof data !== 'object' || typeof data.name !== 'string') {
    throw new ApiError({
      message: 'Unable to load artisan profile.',
      status: 502,
      code: 'SERVER_ERROR',
      details: data,
    })
  }

  return {
    public_id: String(data.public_id ?? idString),
    name: data.name.trim(),
    district: typeof data.district === 'string' ? data.district.trim() : '',
    craft: typeof data.craft === 'string' ? data.craft.trim() : '',
    personal_story:
      typeof data.personal_story === 'string' ? data.personal_story.trim() : '',
    credential_summary:
      typeof data.credential_summary === 'string'
        ? data.credential_summary.trim()
        : '',
    verification_status:
      typeof data.verification_status === 'string'
        ? data.verification_status.trim().toLowerCase()
        : 'pending',
  }
}

export const fetchArtisanByPublicId = fetchArtisanPublicProfile

/**
 * Extract sorted unique districts and grouped ODOP craft categories (with real
 * live design counts) directly from unfiltered GET /designs catalog data.
 */
export function extractCatalogFilterOptions(designs) {
  if (!Array.isArray(designs)) {
    return { districts: [], crafts: [], categories: [], totalCount: 0 }
  }

  const districtSet = new Set()
  const categoryCountMap = new Map()

  for (const design of designs) {
    if (design?.district) districtSet.add(design.district)
    const category =
      design?.craft_category || deriveCraftHierarchy(design).craft_category
    if (category) {
      categoryCountMap.set(category, (categoryCountMap.get(category) || 0) + 1)
    }
  }

  const collator = new Intl.Collator(undefined, { sensitivity: 'base' })
  const districts = [...districtSet].sort(collator.compare)
  const categories = [...categoryCountMap.entries()]
    .map(([craft, count]) => ({ craft, count }))
    .sort((a, b) => collator.compare(a.craft, b.craft))

  return {
    districts,
    crafts: categories.map((entry) => entry.craft),
    categories,
    totalCount: designs.length,
  }
}

/**
 * Group backend GET /designs entries dynamically by ODOP craft category, deriving
 * exact live counts and district summaries without fabricating records.
 */
export function groupDesignsByCategory(designs) {
  if (!Array.isArray(designs) || designs.length === 0) {
    return []
  }

  const collator = new Intl.Collator(undefined, { sensitivity: 'base' })
  const groupMap = new Map()

  for (const design of designs) {
    const craft =
      design?.craft_category || deriveCraftHierarchy(design).craft_category
    if (!craft) continue

    const slug = toCraftSlug(craft)
    let group = groupMap.get(slug)
    if (!group) {
      group = {
        craft,
        slug,
        districtsSet: new Set(),
        designs: [],
      }
      groupMap.set(slug, group)
    }

    if (design.district) {
      group.districtsSet.add(design.district)
    }
    group.designs.push(design)
  }

  return [...groupMap.values()]
    .map((group) => {
      const districts = [...group.districtsSet].sort(collator.compare)
      return {
        craft: group.craft,
        slug: group.slug,
        districts,
        districtLabel: districts.join(' · '),
        designCount: group.designs.length,
        designs: group.designs,
        representativeDesign: group.designs[0],
      }
    })
    .sort((a, b) => collator.compare(a.craft, b.craft))
}

/**
 * Fetch real craft designs from GET /designs and apply normalized synonym-aware
 * search filtering across designs and grouped ODOP categories.
 */
export async function searchCraftCatalog({
  query = '',
  district = '',
  craft = '',
  signal,
} = {}) {
  const designs = await fetchCraftDesigns({ signal, craft })
  const matchingDesigns = filterDesignsBySearch(designs, { query, district })
  const categories = groupDesignsByCategory(designs)
  const matchingCategories = groupDesignsByCategory(matchingDesigns)

  return {
    designs,
    categories,
    matchingDesigns,
    matchingCategories,
  }
}
