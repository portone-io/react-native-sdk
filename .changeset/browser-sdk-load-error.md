---
'@portone/react-native-sdk': minor
---

WebView에서 브라우저 SDK 스크립트를 불러오지 못하면 모든 컴포넌트가 `onError`로 `BrowserSdkLoadFailed` 코드를 전달합니다. `onError`의 오류 타입에 `BrowserSdkLoadError`가 추가됩니다.
