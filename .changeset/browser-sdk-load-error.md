---
'@portone/react-native-sdk': minor
---

WebView에서 브라우저 SDK 스크립트를 불러오지 못하면 모든 컴포넌트가 `onError`로 `SdkLoadFailed` 코드를 전달합니다. `onError`의 오류 타입에 `PortOneError`를 상속하는 `SdkError`가 추가됩니다. `isSdkError()`로 React Native SDK 자체 오류를 구분할 수 있습니다.
