import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { Linking, Platform } from 'react-native'
import { WebView, WebViewProps } from 'react-native-webview'
import type {
  ShouldStartLoadRequest,
  WebViewMessageEvent,
} from 'react-native-webview/lib/WebViewTypes'
import { appScheme } from './appScheme'
import { toError } from './toError'
import { trace } from './trace'

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never

export type PortOneController = {
  readonly webview: WebView | null
  readonly canGoBack: boolean
}

export type PortOneUIController<Request> = {
  readonly webview: WebView | null
  readonly canGoBack: boolean
  updateRequest(request: Request): void
}

type OverridableWebViewProps = Omit<
  WebViewProps,
  | 'request'
  | 'onError'
  | 'onComplete'
  | 'ref'
  | 'source'
  | 'injectedJavaScript'
  | 'injectedJavaScriptBeforeContentLoaded'
  | 'injectedJavaScriptForMainFrameOnly'
  | 'injectedJavaScriptBeforeContentLoadedForMainFrameOnly'
  | 'injectedJavaScriptObject'
  | 'onMessage'
  | 'onShouldStartLoadWithRequest'
  | 'onLoadProgress'
  | 'javaScriptEnabled'
>

export type SdkDelegateRef = PortOneController
export type SdkDelegateProps<Request, Response, ErrorType = Error> = {
  request: DistributiveOmit<Request, 'requestUrl'>
  onError?: (error: ErrorType) => void
  onComplete?: (response: Response) => void
} & OverridableWebViewProps

export type SdkUIDelegateProps<Request, Response, ErrorType = Error> = {
  request: DistributiveOmit<Request, 'requestUrl'>
  onError?: (error: ErrorType) => void
  onComplete?: (response: Response) => void
} & OverridableWebViewProps

export type SdkDelegate<
  Request,
  Response,
  ErrorType = Error,
> = React.ForwardRefExoticComponent<
  SdkDelegateProps<Request, Response, ErrorType> &
    React.RefAttributes<SdkDelegateRef>
>
export type SdkUIDelegate<
  Request,
  Response,
  ControllerRef,
  ErrorType = Error,
> = React.ForwardRefExoticComponent<
  SdkUIDelegateProps<Request, Response, ErrorType> &
    React.RefAttributes<ControllerRef>
>

function onMessage<Response, ErrorType>(
  message: WebViewMessageEvent,
  onError?: (error: ErrorType) => void,
  onComplete?: (response: Response) => void
) {
  trace('onMessage', { data: message.nativeEvent.data })
  const data = parseMessage(message.nativeEvent.data)
  if (data == null) return
  if ('response' in data) {
    onComplete?.(data.response as Response)
  } else if ('error' in data) {
    onError?.(toError(data.error) as ErrorType)
  }
}

function parseMessage(data: string): object | undefined {
  let parsed: unknown
  try {
    parsed = JSON.parse(data)
  } catch {
    return undefined
  }
  return typeof parsed === 'object' && parsed !== null ? parsed : undefined
}

function onShouldStartLoadWithRequest<Response>(
  request: ShouldStartLoadRequest,
  onComplete?: (response: Response) => void
) {
  trace('onShouldStartLoadWithRequest', { request })
  const url = request.url
  const protocol = url.split(':', 2)[0]!
  switch (protocol) {
    case 'about':
    case 'http':
    case 'https': {
      const host = url.slice(protocol.length + 3).split('/', 2)[0]
      // Native Module로 일반화 필요
      if (host === 'gcash.onelink.me' && Platform.OS === 'android') {
        openURL(url)
        return false
      }
      return true
    }
    case 'portone': {
      const [, search] = url.split('?', 2)
      const args =
        search?.split('&')?.flatMap((param) => {
          const [key, value] = param.split('=', 2)
          if (key != null && value != null) {
            return [[decodeURIComponent(key), decodeURIComponent(value)]]
          } else {
            return []
          }
        }) ?? []
      onComplete?.(Object.fromEntries(args) as Response)
      return false
    }
    case 'intent': {
      // https://android.googlesource.com/platform/frameworks/base/+/refs/heads/master/core/java/android/content/Intent.java#8200
      const params = new Map<string, string>()
      const hashIndex = url.lastIndexOf('#')
      if (hashIndex !== -1) {
        for (const param of url.slice(hashIndex + 8).split(';')) {
          if (param === 'end') break
          const [key, value] = param.split('=', 2)
          if (key != null && value != null) {
            params.set(decodeURIComponent(key), decodeURIComponent(value))
          }
        }
      }
      const packageName = params.get('package')
      const scheme = params.get('scheme')
      const withoutIntent = url.slice(
        protocol.length + 1,
        hashIndex === -1 ? undefined : hashIndex
      )
      const redirectUrl =
        scheme != null ? `${scheme}:${withoutIntent}` : withoutIntent
      marketIfFail(redirectUrl, storeUrl(scheme, packageName))
      return false
    }
    default: {
      marketIfFail(url, storeUrl(protocol))
      return false
    }
  }
}

function storeUrl(scheme?: string, packageName?: string) {
  const app = scheme != null ? appScheme[scheme] : undefined

  if (Platform.OS === 'android') {
    const id = packageName?.trim() || app?.android?.trim()
    return id ? `market://details?id=${id}` : undefined
  }

  const id = app?.ios?.trim()
  return id ? `itms-apps://apps.apple.com/app/${id}` : undefined
}

function sdkDelegateHtml(method: string, requestObject: object): string {
  return `<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body>
<script src="https://cdn.portone.io/v2/browser-sdk.js"></script>
<script>
  document.addEventListener('DOMContentLoaded', () => {
    PortOne[${JSON.stringify(method)}](${JSON.stringify(requestObject)}).catch((e) => {
      const error = e instanceof Error ? { ...e, message: e.message } : e
      window.ReactNativeWebView.postMessage(JSON.stringify({ error }))
    })
  })
</script>
<body>
</body>
</html>
`
}

export function createSdkDelegate<
  Request extends object,
  Response,
  ErrorType = Error,
>(method: string): SdkDelegate<Request, Response, ErrorType> {
  return forwardRef<
    SdkDelegateRef,
    SdkDelegateProps<Request, Response, ErrorType>
  >(
    (
      {
        request,
        onError,
        onComplete,
        allowsBackForwardNavigationGestures,
        originWhitelist,
        ...props
      },
      ref
    ) => {
      const [canGoBack, setCanGoBack] = useState(false)
      const webview = useRef<WebView>(null)
      useImperativeHandle(
        ref,
        () => ({
          get webview() {
            return webview.current
          },
          get canGoBack() {
            return canGoBack
          },
        }),
        [canGoBack]
      )

      useEffect(() => {
        const linkHandler = Linking.addEventListener('url', ({ url }) => {
          trace('linkHandler', { url })
        })
        return () => linkHandler.remove()
      }, [])

      useEffect(() => {
        trace('request', { request })
      }, [request])

      const requestObject = {
        ...request,
        redirectUrl: 'portone://blank',
      }
      return (
        // react-native-webview 14.x는 `WebView<P = undefined>`로 선언되어 있어
        // 제네릭을 생략하면 props가 never로 추론된다. (16.0.0에서 수정)
        // https://github.com/react-native-webview/react-native-webview/issues/3970
        <WebView<object>
          {...props}
          ref={webview}
          originWhitelist={originWhitelist ?? ['*']}
          source={{
            html: sdkDelegateHtml(method, requestObject),
            baseUrl: 'https://react-native-sdk-content.portone.io/',
          }}
          onMessage={(event) => onMessage(event, onError, onComplete)}
          onShouldStartLoadWithRequest={(event) =>
            onShouldStartLoadWithRequest(event, onComplete)
          }
          onLoadProgress={(event) => setCanGoBack(event.nativeEvent.canGoBack)}
          allowsBackForwardNavigationGestures={
            allowsBackForwardNavigationGestures ?? true
          }
          javaScriptEnabled
        />
      )
    }
  )
}

function sdkUIDelegateHtml(
  method: string,
  uiType: string,
  requestObject: object,
  callbackPrefix: string
): string {
  return `<!doctype html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body {
    margin: 0;
    height: 100vh;
    display: flex;
    flex-direction: row;
    justify-content: center;
    align-items: center;
    margin: 10px;
  }
  .portone-ui-container {
    flex: 1;
  }
  .portone-ui-container:has(#ui-container-paypal-spb) {
    min-width: 75px;
    max-width: 750px;
  }
</style>
</head>
<body>
<div id="portone-ui-container" class="portone-ui-container"></div>
<script src="https://cdn.portone.io/v2/browser-sdk.js"></script>
<script>
  document.addEventListener('DOMContentLoaded', () => {
    document
      .getElementById('portone-ui-container')
      .setAttribute('data-portone-ui-type', ${JSON.stringify(uiType)})
    PortOne[${JSON.stringify(method)}](
      ${JSON.stringify(requestObject)},
      {
        on${callbackPrefix}Success: (response) => window.ReactNativeWebView.postMessage(JSON.stringify({ response })),
        on${callbackPrefix}Fail: (error) => window.ReactNativeWebView.postMessage(JSON.stringify({ response: error })),
      }
    ).catch((e) => {
      const error = e instanceof Error ? { ...e, message: e.message } : e
      window.ReactNativeWebView.postMessage(JSON.stringify({ error }))
    })
  })
</script>
</body>
`
}

export function createSdkUIDelegate<
  Request extends { uiType: string },
  Response,
  ErrorType = Error,
>(
  method: string,
  callbackPrefix: string,
  updateMethod: string
): SdkUIDelegate<Request, Response, PortOneUIController<Request>, ErrorType> {
  return forwardRef<
    PortOneUIController<Request>,
    SdkUIDelegateProps<Request, Response, ErrorType>
  >(
    (
      {
        request,
        onError,
        onComplete,
        originWhitelist,
        allowsBackForwardNavigationGestures,
        ...props
      },
      ref
    ) => {
      const [canGoBack, setCanGoBack] = useState(false)
      const webview = useRef<WebView>(null)
      useImperativeHandle(
        ref,
        () => ({
          get webview() {
            return webview.current
          },
          get canGoBack() {
            return canGoBack
          },
          updateRequest(newRequest: Request) {
            trace('updateRequest', { newRequest })
            const requestObject = {
              ...newRequest,
              redirectUrl: 'portone://blank',
            }
            webview.current?.injectJavaScript(
              `PortOne[${JSON.stringify(updateMethod)}](${JSON.stringify(requestObject)});`
            )
          },
        }),
        [canGoBack]
      )

      useEffect(() => {
        const linkHandler = Linking.addEventListener('url', ({ url }) => {
          trace('linkHandler', { url })
        })
        return () => linkHandler.remove()
      }, [])

      useEffect(() => {
        trace('request', { request })
      }, [request])

      const requestObject = {
        ...request,
        redirectUrl: 'portone://blank',
      }
      return (
        // react-native-webview 14.x는 `WebView<P = undefined>`로 선언되어 있어
        // 제네릭을 생략하면 props가 never로 추론된다. (16.0.0에서 수정)
        // https://github.com/react-native-webview/react-native-webview/issues/3970
        <WebView<object>
          {...props}
          ref={webview}
          originWhitelist={originWhitelist ?? ['*']}
          source={{
            html: sdkUIDelegateHtml(
              method,
              request.uiType,
              requestObject,
              callbackPrefix
            ),
            baseUrl: 'https://react-native-sdk-content.portone.io/',
          }}
          onMessage={(event) => onMessage(event, onError, onComplete)}
          onShouldStartLoadWithRequest={(event) =>
            onShouldStartLoadWithRequest(event, onComplete)
          }
          onLoadProgress={(event) => setCanGoBack(event.nativeEvent.canGoBack)}
          allowsBackForwardNavigationGestures={
            allowsBackForwardNavigationGestures ?? true
          }
          javaScriptEnabled
        />
      )
    }
  )
}

function openURL(url: string) {
  return Linking.openURL(url).catch((error) => {
    console.warn(
      '[@portone/react-native-sdk] 외부 앱을 열지 못했습니다.',
      url,
      error
    )
  })
}

async function marketIfFail(link: string, market: string | undefined) {
  if (market == null) return openURL(link)
  try {
    return await Linking.openURL(link)
  } catch {
    trace('marketFallback', { link, market })
    return openURL(market)
  }
}
