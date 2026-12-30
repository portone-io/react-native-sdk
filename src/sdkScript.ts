export type BrowserSdkLoadError = Error & {
  code: 'BrowserSdkLoadFailed'
}

const browserSdkLoadError: Pick<BrowserSdkLoadError, 'code' | 'message'> = {
  code: 'BrowserSdkLoadFailed',
  message: '포트원 브라우저 SDK를 불러오지 못했습니다.',
}

export function sdkScript(
  method: string,
  requestObject: object,
  ui?: { uiType: string; callbackPrefix: string }
): string {
  const sdkMethod = `window.PortOne[${JSON.stringify(method)}]`
  const request = JSON.stringify(requestObject)
  const invoke = ui
    ? `document
        .getElementById('portone-ui-container')
        .setAttribute('data-portone-ui-type', ${JSON.stringify(ui.uiType)})
      await ${sdkMethod}(${request}, {
        on${ui.callbackPrefix}Success: (response) => send({ response }),
        on${ui.callbackPrefix}Fail: (error) => send({ response: error }),
      })`
    : `await ${sdkMethod}(${request})`

  return `<script src="https://cdn.portone.io/v2/browser-sdk.js"></script>
<script>
  document.addEventListener('DOMContentLoaded', async () => {
    const send = (data) => window.ReactNativeWebView.postMessage(JSON.stringify(data))
    if (!window.PortOne) {
      send({ error: ${JSON.stringify(browserSdkLoadError)} })
      return
    }
    try {
      ${invoke}
    } catch (e) {
      const error = e instanceof Error ? { ...e, message: e.message } : e
      send({ error })
    }
  })
</script>`
}
