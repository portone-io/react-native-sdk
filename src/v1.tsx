import type {
  CertificationRequest,
  CertificationResponse,
  V1Request,
} from '@portone/browser-sdk/v1'
import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { Linking, Platform } from 'react-native'
import { WebView } from 'react-native-webview'
import {
  onShouldStartLoadWithRequest,
  type PortOneController,
  type SdkDelegateProps,
} from './SdkDelegate'
import { sdkRedirectParseError } from './SdkError'
import {
  inicisResponse,
  isAppReturn,
  isCompletionPath,
  niceTransferUrl,
  paymentResponse,
  type PaymentResponse,
  redirectResponse,
  withoutResultParams,
} from './v1Response'
import { toError } from './toError'
import {
  baseUrl,
  hyundaiScript,
  isHyundaiPage,
  isV1Source,
  v1Html,
} from './v1Html'

type Props<Q, R> = SdkDelegateProps<Q, R> & {
  userCode: string
  tierCode?: string
}

type V1Delegate<Q, R> = React.ForwardRefExoticComponent<
  Props<Q, R> & React.RefAttributes<PortOneController>
>

function delegate<Q extends V1Request | CertificationRequest, R>(
  method: 'request_pay' | 'certification'
) {
  return forwardRef<PortOneController, Props<Q, R>>(
    ({ userCode, tierCode, request, onComplete, onError, ...props }, ref) => {
      const webview = useRef<WebView>(null)
      const finished = useRef(false)
      const hyundaiLoaded = useRef(false)
      const iosPayment = method === 'request_pay' && Platform.OS === 'ios'
      const [canGoBack, setCanGoBack] = useState(false)
      useImperativeHandle(
        ref,
        () => ({
          get webview() {
            return webview.current
          },
          canGoBack,
        }),
        [canGoBack]
      )
      // Freeze the transaction for this mount. A parent render must not submit another order.
      const [{ redirect: completionUrl, source, merchantUid, transferScheme }] =
        useState(() => {
          const redirect = withoutResultParams(
            request.m_redirect_url?.trim() || baseUrl + 'done'
          )
          const scheme =
            method === 'request_pay' &&
            'pay_method' in request &&
            request.pay_method === 'trans'
              ? request.app_scheme?.replace(/:\/\/$/, '')
              : undefined
          const html = v1Html({ userCode, tierCode, method, request, redirect })
          return {
            redirect,
            merchantUid: request.merchant_uid,
            transferScheme: scheme,
            source: { html, baseUrl },
          }
        })

      useEffect(() => {
        if (!transferScheme) return
        const subscription = Linking.addEventListener('url', ({ url }) => {
          if (finished.current) return
          const next = niceTransferUrl(url, transferScheme)
          if (!next) return
          webview.current?.injectJavaScript(
            `window.location.href = ${JSON.stringify(next)}; true;`
          )
        })
        return () => subscription.remove()
      }, [transferScheme])

      function fail(error: unknown) {
        if (finished.current) return
        finished.current = true
        onError?.(toError(error))
      }
      function complete(response: unknown) {
        if (finished.current) return
        if (
          !response ||
          typeof response !== 'object' ||
          Array.isArray(response)
        )
          return fail('V1 응답을 해석할 수 없습니다.')
        if (
          merchantUid &&
          'merchant_uid' in response &&
          response.merchant_uid &&
          response.merchant_uid !== merchantUid
        )
          return
        finished.current = true
        onComplete?.(response as R)
      }

      return (
        <WebView<object>
          {...props}
          ref={webview}
          javaScriptEnabled
          sharedCookiesEnabled={
            props.sharedCookiesEnabled ?? method === 'request_pay'
          }
          injectedJavaScript={iosPayment ? hyundaiScript : undefined}
          onLoad={(event) => {
            hyundaiLoaded.current =
              iosPayment && isHyundaiPage(event.nativeEvent.url)
            props.onLoad?.(event)
          }}
          originWhitelist={props.originWhitelist ?? ['*']}
          source={source}
          onLoadProgress={(event) => setCanGoBack(event.nativeEvent.canGoBack)}
          onError={(event) => {
            const { code, domain, url } = event.nativeEvent
            if (
              iosPayment &&
              code === -1005 &&
              domain === 'NSURLErrorDomain' &&
              (hyundaiLoaded.current || isHyundaiPage(url))
            ) {
              event.preventDefault()
              return
            }
            fail(event.nativeEvent)
          }}
          onMessage={({ nativeEvent }) => {
            if (finished.current || !isV1Source(nativeEvent.url)) return
            let message
            try {
              message = JSON.parse(nativeEvent.data)
            } catch (error) {
              return fail(error)
            }
            if (message?.error) fail(message.error)
            else if (method === 'request_pay')
              complete(paymentResponse(message?.response))
            else complete(message?.response)
          }}
          onShouldStartLoadWithRequest={(event) => {
            if (finished.current) return false
            const { url } = event
            const ownScheme = transferScheme && isAppReturn(url, transferScheme)
            if (
              isCompletionPath(url, completionUrl) ||
              (iosPayment && ownScheme)
            ) {
              if (event.isTopFrame === false) return false
              let result
              try {
                result = ownScheme
                  ? inicisResponse(url, completionUrl, merchantUid)
                  : redirectResponse(url, completionUrl, merchantUid, method)
              } catch {
                fail(sdkRedirectParseError())
                return false
              }
              if (result) complete(result)
              return false
            }
            return onShouldStartLoadWithRequest(event, {
              onLaunchFailure: method === 'certification' ? fail : undefined,
            })
          }}
        />
      )
    }
  )
}

export const Payment: V1Delegate<V1Request, PaymentResponse> = delegate<
  V1Request,
  PaymentResponse
>('request_pay')
export const Certification: V1Delegate<
  CertificationRequest,
  CertificationResponse
> = delegate<CertificationRequest, CertificationResponse>('certification')
export type { PortOneController } from './SdkDelegate'
export type { PaymentResponse } from './v1Response'
export { isSdkError, type SdkError } from './SdkError'
