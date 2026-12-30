import type { PortOneError } from '@portone/browser-sdk/v2'

export interface SdkError extends PortOneError {
  __portOneErrorType: 'SdkError'
  code: 'SdkLoadFailed' | 'SdkRedirectParseFailed'
}

export const sdkLoadError = {
  __portOneErrorType: 'SdkError',
  code: 'SdkLoadFailed',
  message: '포트원 브라우저 SDK를 불러오지 못했습니다.',
} satisfies Pick<SdkError, '__portOneErrorType' | 'code' | 'message'>

export function sdkRedirectParseError(): SdkError {
  return Object.assign(new Error('리디렉션 응답을 해석할 수 없습니다.'), {
    __portOneErrorType: 'SdkError',
    code: 'SdkRedirectParseFailed',
  } as const)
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
