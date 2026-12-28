import { API_BASE_URL, DEFAULT_REQUEST_TIMEOUT_MS } from '../utils/config.js'

let clientConfig = {
  getToken: null,
  onUnauthorized: null,
}

export function configureApiClient({ getToken = null, onUnauthorized = null } = {}) {
  clientConfig = { getToken, onUnauthorized }
}

export class ApiError extends Error {
  constructor({
    message,
    status = 0,
    code = 'HTTP_ERROR',
    fieldErrors = {},
    details = null,
    isAborted = false,
  }) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
    this.details = details
    this.isAborted = isAborted
  }
}

function getStatusCodeTag(status) {
  if (status === 401) return 'UNAUTHORIZED'
  if (status === 403) return 'FORBIDDEN'
  if (status === 404) return 'NOT_FOUND'
  if (status === 409) return 'CONFLICT'
  if (status === 422) return 'VALIDATION_ERROR'
  if (status >= 500) return 'SERVER_ERROR'
  return 'HTTP_ERROR'
}

function getDefaultStatusMessage(status) {
  if (status === 401) return 'Authentication is required or your session has expired.'
  if (status === 403) return 'You do not have permission to perform this action.'
  if (status === 404) return 'The requested resource was not found.'
  if (status === 409) return 'This request conflicts with an existing record.'
  if (status === 422) return 'Please check the highlighted form fields and try again.'
  if (status >= 500) return 'The HeritageSetu server encountered an error. Please try again.'
  return `Request failed with status ${status}.`
}

function cleanPydanticMessage(msg) {
  if (typeof msg !== 'string') return 'Invalid value.'
  return msg.replace(/^Value error,\s*/i, '').trim()
}

export function normalizeFastApiError(status, payload) {
  const code = getStatusCodeTag(status)
  const fieldErrors = {}
  let message = getDefaultStatusMessage(status)

  if (payload && typeof payload === 'object') {
    const detail = payload.detail

    if (typeof detail === 'string' && detail.trim()) {
      message = detail.trim()
    } else if (Array.isArray(detail) && detail.length > 0) {
      const messages = []

      for (const issue of detail) {
        if (!issue || typeof issue !== 'object') continue
        const msgText = cleanPydanticMessage(issue.msg)
        if (msgText) messages.push(msgText)

        if (Array.isArray(issue.loc)) {
          const filteredLoc = issue.loc.filter(
            (part) => part !== 'body' && part !== 'query' && part !== 'path',
          )
          const fieldKey = filteredLoc.length > 0 ? filteredLoc.join('.') : '_form'
          if (!fieldErrors[fieldKey] && msgText) {
            fieldErrors[fieldKey] = msgText
          }
        }
      }

      if (messages.length > 0) {
        message = messages[0]
      }
    } else if (typeof payload.message === 'string' && payload.message.trim()) {
      message = payload.message.trim()
    }
  } else if (typeof payload === 'string' && payload.trim()) {
    message = payload.trim()
  }

  return new ApiError({
    message,
    status,
    code,
    fieldErrors,
    details: payload,
  })
}

function buildUrl(path, params) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const baseUrl = path.startsWith('http://') || path.startsWith('https://')
    ? path
    : `${API_BASE_URL}${normalizedPath}`

  if (!params || typeof params !== 'object') {
    return baseUrl
  }

  const search = new URLSearchParams()
  for (const [key, rawValue] of Object.entries(params)) {
    if (rawValue === undefined || rawValue === null || rawValue === '') continue
    if (Array.isArray(rawValue)) {
      for (const item of rawValue) {
        if (item !== undefined && item !== null && item !== '') {
          search.append(key, String(item))
        }
      }
    } else {
      search.append(key, String(rawValue))
    }
  }

  const query = search.toString()
  if (!query) return baseUrl
  return `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}${query}`
}

async function parseResponseBody(response, responseType) {
  if (response.status === 204 || response.status === 205) {
    return null
  }

  const contentLength = response.headers.get('content-length')
  if (contentLength === '0') {
    return null
  }

  if (responseType === 'blob') {
    return response.blob()
  }
  if (responseType === 'text') {
    return response.text()
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase()
  if (contentType.includes('application/json') || contentType.includes('+json')) {
    const text = await response.text()
    return text ? JSON.parse(text) : null
  }

  if (contentType.startsWith('text/')) {
    return response.text()
  }

  if (
    contentType.startsWith('image/') ||
    contentType.includes('application/octet-stream') ||
    contentType.includes('application/pdf')
  ) {
    return response.blob()
  }

  const fallbackText = await response.text()
  if (!fallbackText) return null
  try {
    return JSON.parse(fallbackText)
  } catch {
    return fallbackText
  }
}

function createAbortController(externalSignal, timeoutMs) {
  const controller = new AbortController()
  let timedOut = false
  let timeoutId = null

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason)
    } else {
      const handleAbort = () => controller.abort(externalSignal.reason)
      externalSignal.addEventListener('abort', handleAbort, { once: true })
    }
  }

  if (typeof timeoutMs === 'number' && timeoutMs > 0) {
    timeoutId = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, timeoutMs)
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      if (timeoutId !== null) clearTimeout(timeoutId)
    },
  }
}

export async function apiRequest(
  path,
  {
    method = 'GET',
    body,
    headers = {},
    params,
    token,
    signal,
    timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
    responseType,
    skipAuthHandler = false,
  } = {},
) {
  const resolvedToken =
    token !== undefined
      ? token
      : typeof clientConfig.getToken === 'function'
        ? clientConfig.getToken()
        : null

  const requestHeaders = new Headers(headers)
  if (!requestHeaders.has('Accept')) {
    requestHeaders.set('Accept', responseType === 'blob' ? '*/*' : 'application/json')
  }
  if (resolvedToken) {
    requestHeaders.set('Authorization', `Bearer ${resolvedToken}`)
  }

  let preparedBody
  if (body !== undefined && body !== null) {
    const isBinaryOrForm =
      typeof body === 'string' ||
      body instanceof FormData ||
      body instanceof Blob ||
      body instanceof URLSearchParams

    if (isBinaryOrForm) {
      preparedBody = body
    } else {
      if (!requestHeaders.has('Content-Type')) {
        requestHeaders.set('Content-Type', 'application/json')
      }
      preparedBody = JSON.stringify(body)
    }
  }

  const abortState = createAbortController(signal, timeoutMs)

  try {
    if (abortState.signal.aborted) {
      throw new ApiError({
        message: abortState.didTimeout()
          ? 'The request timed out. Please check your connection and try again.'
          : 'The request was cancelled.',
        status: 0,
        code: 'ABORTED',
        isAborted: true,
      })
    }

    const response = await fetch(buildUrl(path, params), {
      method,
      headers: requestHeaders,
      body: preparedBody,
      signal: abortState.signal,
    })

    const parsedBody = await parseResponseBody(response, responseType)

    if (!response.ok) {
      const apiError = normalizeFastApiError(response.status, parsedBody)

      if (
        response.status === 401 &&
        !skipAuthHandler &&
        resolvedToken &&
        typeof clientConfig.onUnauthorized === 'function'
      ) {
        clientConfig.onUnauthorized(apiError)
      }

      throw apiError
    }

    return parsedBody
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }

    if ((error && error.name === 'AbortError') || abortState.signal.aborted) {
      throw new ApiError({
        message: abortState.didTimeout()
          ? 'The request timed out. Please check your connection and try again.'
          : 'The request was cancelled.',
        status: 0,
        code: 'ABORTED',
        isAborted: true,
      })
    }

    throw new ApiError({
      message:
        'Unable to reach the HeritageSetu backend service. Please verify the server is running.',
      status: 0,
      code: 'NETWORK_ERROR',
      details: error?.message || null,
    })
  } finally {
    abortState.cleanup()
  }
}

export const apiClient = {
  request: apiRequest,
  get: (path, options = {}) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body, options = {}) =>
    apiRequest(path, { ...options, method: 'POST', body }),
  patch: (path, body, options = {}) =>
    apiRequest(path, { ...options, method: 'PATCH', body }),
}

export default apiClient
