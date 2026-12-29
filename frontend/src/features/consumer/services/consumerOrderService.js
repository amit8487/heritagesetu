import { apiClient, ApiError } from '../../../services/apiClient.js'

function normalizeOrderItem(rawItem) {
  if (!rawItem || typeof rawItem !== 'object') {
    return null
  }

  return {
    item_id: rawItem.item_id ?? null,
    offer_id: rawItem.offer_id ?? null,
    artisan_public_id:
      typeof rawItem.artisan_public_id === 'string'
        ? rawItem.artisan_public_id.trim()
        : rawItem.artisan_public_id
          ? String(rawItem.artisan_public_id)
          : null,
    quantity:
      typeof rawItem.quantity === 'number' && Number.isFinite(rawItem.quantity)
        ? rawItem.quantity
        : 0,
    unit_price_inr:
      typeof rawItem.unit_price_inr === 'number' &&
      Number.isFinite(rawItem.unit_price_inr)
        ? rawItem.unit_price_inr
        : null,
  }
}

function normalizeOrder(rawOrder) {
  if (
    !rawOrder ||
    typeof rawOrder !== 'object' ||
    rawOrder.order_id === undefined ||
    rawOrder.order_id === null
  ) {
    return null
  }

  return {
    order_id: rawOrder.order_id,
    status:
      typeof rawOrder.status === 'string' && rawOrder.status.trim()
        ? rawOrder.status.trim().toLowerCase()
        : 'placed',
    total_inr:
      typeof rawOrder.total_inr === 'number' &&
      Number.isFinite(rawOrder.total_inr)
        ? rawOrder.total_inr
        : null,
    created_at:
      typeof rawOrder.created_at === 'string' && rawOrder.created_at.trim()
        ? rawOrder.created_at.trim()
        : null,
    items: Array.isArray(rawOrder.items)
      ? rawOrder.items.map(normalizeOrderItem).filter(Boolean)
      : [],
  }
}

/**
 * Submit a live customer order to POST /orders.
 * Strictly sends only `{ items: [{ offer_id, quantity }] }` so authoritative
 * prices, stock validation, and totals remain server-derived.
 */
export async function createOrder({ offerId, quantity, signal } = {}) {
  const parsedOfferId = Number(offerId)
  const parsedQuantity = Number(quantity)

  if (!Number.isInteger(parsedOfferId) || parsedOfferId <= 0) {
    throw new ApiError({
      message: 'Invalid offer identifier.',
      status: 422,
      code: 'VALIDATION_ERROR',
    })
  }

  if (!Number.isInteger(parsedQuantity) || parsedQuantity <= 0) {
    throw new ApiError({
      message: 'Order quantity must be a whole number of at least 1.',
      status: 422,
      code: 'VALIDATION_ERROR',
    })
  }

  const response = await apiClient.post(
    '/orders',
    {
      items: [
        {
          offer_id: parsedOfferId,
          quantity: parsedQuantity,
        },
      ],
    },
    { signal },
  )

  const normalized = normalizeOrder(response)
  if (!normalized) {
    throw new ApiError({
      message: 'Unexpected order confirmation response from the server.',
      status: 502,
      code: 'SERVER_ERROR',
      details: response,
    })
  }

  return normalized
}

/**
 * Fetch authenticated customer's order history from GET /orders/me.
 * Propagates 401/403/network errors rather than masking failures as empty state.
 */
export async function fetchMyOrders({ signal } = {}) {
  const data = await apiClient.get('/orders/me', { signal })

  if (!Array.isArray(data)) {
    throw new ApiError({
      message: 'Unable to load your orders. Please try again.',
      status: 502,
      code: 'SERVER_ERROR',
      details: data,
    })
  }

  const orders = data.map(normalizeOrder).filter(Boolean)

  orders.sort((a, b) => {
    const timeA = a.created_at ? Date.parse(a.created_at) : 0
    const timeB = b.created_at ? Date.parse(b.created_at) : 0
    if (Number.isFinite(timeA) && Number.isFinite(timeB) && timeA !== timeB) {
      return timeB - timeA
    }
    return Number(b.order_id) - Number(a.order_id)
  })

  return orders
}

/**
 * Fetch a single order owned by the authenticated customer from GET /orders/{order_id}.
 */
export async function fetchOrderById(orderId, { signal } = {}) {
  const idString = String(orderId ?? '').trim()
  if (!/^\d+$/.test(idString) || Number(idString) <= 0) {
    throw new ApiError({
      message: 'Order not found.',
      status: 404,
      code: 'NOT_FOUND',
    })
  }

  const data = await apiClient.get(
    `/orders/${encodeURIComponent(idString)}`,
    { signal },
  )

  const normalized = normalizeOrder(data)
  if (!normalized) {
    throw new ApiError({
      message: 'Unable to load order details. Please try again.',
      status: 502,
      code: 'SERVER_ERROR',
      details: data,
    })
  }

  return normalized
}
