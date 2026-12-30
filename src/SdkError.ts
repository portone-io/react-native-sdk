import type { PortOneError } from '@portone/browser-sdk/v2'

export interface SdkError extends PortOneError {
  __portOneErrorType: 'SdkError'
  code: 'SdkLoadFailed'
}

export function isSdkError(error: unknown): error is SdkError {
  return (
    error != null &&
    typeof error === 'object' &&
    '__portOneErrorType' in error &&
    // oxlint-disable-next-line no-underscore-dangle -- 브라우저 SDK와 같은 오류 식별자를 사용합니다.
    error.__portOneErrorType === 'SdkError'
  )
}
