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
export function paymentResponse(source: PaymentResponse) {
  const response: PaymentResponse = {}
  for (const key of paymentKeys) {
    const value = source[key]
    if (typeof value === 'string') response[key] = value
  }
  if (source.imp_uid === null) response.imp_uid = null
  return response
}

export function isCompletionPath(url: string, redirect: string) {
  return url.split(/[?#]/, 1)[0] === redirect.split('?', 1)[0]
}

export function redirectResponse(url: string, redirect: string) {
  const { state } = parseQuery(queryOf(redirect))
  const params = parseQuery(queryOf(url))
  if (state !== undefined && params.state !== state) return undefined
  return params
}

export function certificationResponse(source: object) {
  if (!('success' in source)) return source
  const { success, ...fields } = source
  if (typeof success === 'boolean') return source
  if (success === 'true' || success === 'false')
    return { ...fields, success: success === 'true' }
  return fields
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
export function inicisResponse(url: string, redirect: string) {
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
    redirect
  )
  if (!response?.imp_uid || !response.merchant_uid) return undefined
  return response
}
