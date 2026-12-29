/**
 * Convert an ODOP craft category name to a URL-safe kebab slug.
 */
export function toCraftSlug(craftName) {
  return String(craftName ?? '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Find the matching category entry from grouped backend categories for a route slug.
 */
export function findCategoryBySlug(craftSlug, categories) {
  const normalizedTarget = toCraftSlug(craftSlug)
  if (!normalizedTarget || !Array.isArray(categories)) {
    return null
  }

  return (
    categories.find((entry) => toCraftSlug(entry?.craft) === normalizedTarget) ||
    null
  )
}
