---
'@portone/react-native-sdk': patch
---

WebView에 로드된 결제 페이지의 스크립트가 JSON이 아닌 메시지를 `postMessage`로 보내도 앱이 종료되지 않도록, SDK 형식이 아닌 메시지는 무시합니다.
