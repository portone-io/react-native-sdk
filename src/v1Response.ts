import type { PaymentResponse as BrowserPaymentResponse } from '@portone/browser-sdk/v1'
import { parseQuery, queryOf } from './parseQuery'

const paymentKeys = [
  'imp_uid',
  'merchant_uid',
  'error_code',
  'error_msg',
] as const
export type PaymentResponse = Pick<
  BrowserPaymentResponse,
  (typeof paymentKeys)[number]
>

// Both request_pay callbacks and redirects expose the mobile redirect fields.
export function paymentResponse(
  source: PaymentResponse | undefined,
  expected: PaymentResponse = {}
) {
  if (!source) return undefined
  const response: PaymentResponse = {}
  let hasResult = false
  for (const key of paymentKeys) {
    const value = source[key]
    if (typeof value !== 'string') continue
    response[key] = value
    if (value && value !== expected[key]) hasResult = true
  }
  if (source.imp_uid === null) response.imp_uid = null
  return hasResult ? response : undefined
}

const resultKeys = [
  'imp_uid',
  'error_code',
  'error_msg',
  'success',
  'imp_success',
]

// Keep the original encoding and order of the merchant's other parameters.
export function withoutResultParams(redirect: string) {
  const index = redirect.indexOf('?')
  if (index < 0 || redirect.includes('#')) return redirect
  const pairs = redirect.slice(index + 1).split('&')
  const kept = pairs.filter((pair) => {
    try {
      return !resultKeys.includes(decodeURIComponent(pair.split('=', 1)[0]!))
    } catch {
      // Leave malformed keys to the redirect parser, not the render path.
      return true
    }
  })
  if (kept.length === pairs.length) return redirect
  const path = redirect.slice(0, index)
  return kept.length ? path + '?' + kept.join('&') : path
}

export function isCompletionPath(url: string, redirect: string) {
  return url.split(/[?#]/, 1)[0] === redirect.split('?', 1)[0]
}

export function redirectResponse(
  url: string,
  redirect: string,
  merchantUid?: string,
  method: 'request_pay' | 'certification' = 'request_pay'
) {
  if (!isCompletionPath(url, redirect)) return undefined
  const expected = parseQuery(queryOf(redirect))
  const params = parseQuery(queryOf(url))
  // The server can rewrite the merchant's query when it adds the result.
  if (expected.state !== undefined && params.state !== expected.state)
    return undefined
  if (
    merchantUid &&
    params.merchant_uid !== undefined &&
    params.merchant_uid !== merchantUid
  )
    return undefined

  if (method === 'request_pay') return paymentResponse(params, expected)

  const fields: Record<string, unknown> = Object.create(null)
  for (const [key, value] of Object.entries(params)) {
    if (key === 'success' || key === 'imp_success') {
      if (value === 'true' || value === 'false') fields[key] = value === 'true'
    } else if (key === 'paid_at' || key === 'paid_amount') {
      const number = Number(value)
      if (
        value.trim() &&
        Number.isFinite(number) &&
        (key !== 'paid_at' || Number.isInteger(number))
      )
        fields[key] = number
    } else if (
      key === 'custom_data' &&
      (value.startsWith('{') || value.startsWith('['))
    ) {
      try {
        fields[key] = JSON.parse(value)
      } catch {
        fields[key] = value
      }
    } else {
      fields[key] = value
    }
  }
  // A return URL's own query parameters are not a transaction result.
  const hasResult = resultKeys.some(
    (key) =>
      params[key] !== expected[key] &&
      (typeof fields[key] === 'boolean' || !!fields[key])
  )
  return hasResult ? fields : undefined
}

export function isAppReturn(url: string, scheme: string) {
  return url.toLowerCase().startsWith(scheme.toLowerCase() + '://')
}

// Legacy NICE transfers resume in the WebView with the original return query.
export function niceTransferUrl(url: string, scheme: string) {
  if (!isAppReturn(url, scheme)) return undefined
  let query = queryOf(url)
  try {
    if (!query.includes('=')) query = decodeURIComponent(query)
    const callback = parseQuery(query).callbackparam1
    if (
      callback &&
      /^https:\/\/(?:[a-z0-9-]+\.)*nicepay\.co\.kr\/[\w./-]+$/i.test(callback)
    ) {
      return callback + '?' + query
    }
  } catch {
    // Ignore malformed app links.
  }
  return undefined
}

// Inicis wraps the completion URL in the final iOS WebView navigation.
// The earlier Linking event only brings the app to the foreground.
export function inicisResponse(
  url: string,
  redirect: string,
  merchantUid?: string
) {
  const payload = url.slice(url.indexOf('://') + 3).replace(/^\?/, '')
  // Some versions escape the outer delimiters, but not the first "=".
  const query = payload.replace(
    /%26(?=(?:imp_uid|merchant_uid|error_code|error_msg|m_redirect_url)=)/gi,
    '&'
  )
  const parts = query.split('&')
  const result: string[] = []
  let nested: string | undefined
  for (const part of parts) {
    if (part.startsWith('m_redirect_url=')) {
      nested = decodeURIComponent(part.slice('m_redirect_url='.length))
    } else if (paymentKeys.some((key) => part.startsWith(key + '='))) {
      result.push(part)
    }
  }
  if (!nested || !isCompletionPath(nested, redirect)) return undefined
  const response = redirectResponse(
    nested + (nested.includes('?') ? '&' : '?') + result.join('&'),
    redirect,
    merchantUid
  )
  if (!response?.imp_uid || !response.merchant_uid) return undefined
  return response
}
