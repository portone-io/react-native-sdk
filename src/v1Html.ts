import { sdkLoadError } from './SdkError'

const origin = 'https://react-native-sdk-content.portone.io'
export const baseUrl = origin + '/v1/'

// Android's WebMessageListener supplies an origin. WKWebView supplies the full frame URL.
export function isV1Source(url: string) {
  return url === baseUrl || url === origin || url === origin + '/'
}

export function v1Html({
  userCode,
  tierCode,
  method,
  request,
  redirect,
}: {
  userCode: string
  tierCode?: string
  method: 'request_pay' | 'certification'
  request: object
  redirect: string
}) {
  const args = JSON.stringify({
    userCode,
    tierCode,
    method,
    request: { ...request, m_redirect_url: redirect },
  }).replace(/</g, '\\u003c')
  return `<!doctype html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<script src="https://cdn.iamport.kr/v1/iamport.js"></script></head><body>
<script>
  const send = message => window.ReactNativeWebView.postMessage(JSON.stringify(message))
  try {
    const {userCode,tierCode,method,request} = ${args}
    if(!/^https?:\\/\\/[^/#?]+[^#]*$/.test(request.m_redirect_url) || request.m_redirect_url.split("?")[0] === location.href.split("?")[0]) throw new Error("리디렉션 URL을 확인하세요.")
    if(!userCode.trim() || request.popup) throw new Error("userCode가 필요하며 팝업은 지원하지 않습니다.")
    if(typeof IMP === 'undefined' || !IMP || typeof IMP[method] !== 'function' || typeof IMP[tierCode ? 'agency' : 'init'] !== 'function') {
      send({error: ${JSON.stringify(sdkLoadError)}})
    } else {
      if(tierCode) IMP.agency(userCode,tierCode)
      else IMP.init(userCode)
      IMP[method]({...request,popup:false}, response => send({response}))
    }
  } catch(error) {
    send({error:{...error,message:String(error.message || error)}})
  }
</script></body></html>`
}

// Hyundai Card on iOS can lose the automatic navigation on app return.
// Leave the manual confirmation button available once signing has finished.
const hyundaiPage = 'https://ansimclick.hyundaicard.com/mobile3/MBITFX500.jsp'
export function isHyundaiPage(url?: string) {
  return url?.split(/[;?#]/, 1)[0] === hyundaiPage
}

export const hyundaiScript = `
(function () {
  if (location.href.split(/[;?#]/, 1)[0] !== ${JSON.stringify(hyundaiPage)}) return
  const check = window.doSignCheck
  if (typeof check !== 'function') return
  window.doSignCheck = function (...args) {
    if (document.Reg_Form?.signFlag?.value === 'Y') return
    return check.apply(this, args)
  }
})();
true;`
