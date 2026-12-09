---
'@portone/react-native-sdk': patch
---

외부 앱을 열지 못했을 때 `market://details?id=undefined`처럼 잘못된 스토어 주소로 이동하지 않도록, 플랫폼에 맞는 스토어 정보가 있을 때만 스토어로 이동합니다. `intent://` URL에 `package`가 없거나 iOS에서 `intent://` URL을 받으면 앱 스킴 목록에서 스토어 정보를 찾습니다.
