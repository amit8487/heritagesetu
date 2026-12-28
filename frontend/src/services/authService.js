import { apiClient, ApiError } from './apiClient.js'

const VALID_TOKEN_ROLES = new Set(['consumer', 'seller', 'admin'])

export function normalizeCanonicalRole(role) {
  if (role === 'artisan') return 'seller'
  return VALID_TOKEN_ROLES.has(role) ? role : null
}

export function getDefaultRouteForRole(role) {
  const canonical = normalizeCanonicalRole(role)
  if (canonical === 'seller') return '/seller'
  if (canonical === 'admin') return '/admin'
  if (canonical === 'consumer') return '/crafts'
  return '/'
}

export function getLoginPathForRole(role) {
  const canonical = normalizeCanonicalRole(role)
  if (canonical === 'seller') return '/seller/login'
  if (canonical === 'admin') return '/admin/login'
  return '/login'
}

export async function loginWithCredentials({ email, password, role }, { signal } = {}) {
  const data = await apiClient.post(
    '/auth/login',
    {
      email: email.trim(),
      password,
      role,
    },
    {
      token: null,
      skipAuthHandler: true,
      signal,
    },
  )

  const canonicalRole = normalizeCanonicalRole(data?.role)
  if (!data || typeof data.access_token !== 'string' || !data.access_token || !canonicalRole) {
    throw new ApiError({
      message: 'Received an unexpected authentication response from the server.',
      status: 500,
      code: 'SERVER_ERROR',
      details: data,
    })
  }

  return {
    accessToken: data.access_token,
    tokenType: data.token_type || 'bearer',
    role: canonicalRole,
  }
}

export async function registerConsumer({ name, email, password }, { signal } = {}) {
  return apiClient.post(
    '/auth/register/consumer',
    {
      name: name.trim(),
      email: email.trim(),
      password,
    },
    {
      token: null,
      skipAuthHandler: true,
      signal,
    },
  )
}

export async function registerSeller(
  {
    name,
    email,
    password,
    district,
    craft,
    personal_story = '',
    credential_summary = '',
  },
  { signal } = {},
) {
  return apiClient.post(
    '/auth/register/seller',
    {
      name: name.trim(),
      email: email.trim(),
      password,
      district: district.trim(),
      craft: craft.trim(),
      personal_story: personal_story.trim(),
      credential_summary: credential_summary.trim(),
    },
    {
      token: null,
      skipAuthHandler: true,
      signal,
    },
  )
}
