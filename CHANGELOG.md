# @portone/react-native-sdk

## 0.8.2

### Patch Changes

- 3d34d92: 외부 결제 앱을 열 수 없을 때, 유효한 스토어 주소가 있는 경우에만 이동합니다.
- 933b0d5: `IssueBillingKeyUI`의 `updateRequest`가 결제 UI용 갱신 함수(`updateLoadPaymentUIRequest`)를 호출해 요청이 갱신되지 않던 문제를 수정합니다. 갱신한 요청에도 처음 요청과 같은 `redirectUrl`을 넣습니다.

## 0.8.1

### Patch Changes

- a70d4c0: WebView에 로드된 결제 페이지의 스크립트가 JSON이 아닌 메시지를 `postMessage`로 보내도 앱이 종료되지 않도록, SDK 형식이 아닌 메시지는 무시합니다.

## 0.8.0

### Minor Changes

- 247b3aa: canOpenURL 대신 openURL로 외부 결제 앱을 직접 실행하도록 변경합니다. AndroidManifest.xml의 `<queries>` 및 Info.plist의 `LSApplicationQueriesSchemes` 설정이 더 이상 필요하지 않으며, Expo config plugin은 no-op으로 유지됩니다.

### Patch Changes

- 271207f: `onError`로 전달되는 오류에 브라우저 SDK 오류의 `code` 등 속성을 보존하고, `onError`의 오류 타입을 메서드별 브라우저 SDK 오류 타입(`IdentityVerificationError`, `PaymentError` 등)으로 지정합니다.

## 0.7.0

### Minor Changes

- 0766df0: expo-intent-launcher 의존성 제거 및 제3자 앱 시작 시 신규 task 생성

### Patch Changes

- e7e132a: sdkDelegate 의 타입을 수정하고, 잘못된 의존성 사용으로 인한 코드 리팩토링

## 0.6.0

### Minor Changes

- a70cbb9: 불필요한 app scheme 정리 및 plugin 업데이트

## 0.5.1

### Patch Changes

- 03dac55: gcash 딥링크 대응

## 0.4.2

### Patch Changes

- 248d820: 신한은행 appScheme 추가 (backport)

## 0.5.0

### Minor Changes

- 9b70f38: Use startActivityAsync instead of Linking.openURL in Android (added expo-intent-launcher peer dependency)

### Patch Changes

- 9287b46: 신한은행 appScheme 추가

## 0.4.1

### Patch Changes

- 5a91683: intent:appscheme:// 형식 URL 대응

## 0.4.0

### Minor Changes

- 4de7219: \* embed content HTML
  - rename PgPayment to PaymentUI
  - fix: pass PaymentUI response via postMessage
- a597a07: \* bypass WebView props
  - fix: decode URL components in success response
  - fix: eslint warning message (#23)
- 862ef0e: IssueBillingKeyUI 버그 수정

### Patch Changes

- 7f5b99c: PASS 앱 추가
- ecdd4fd: sdkDelegate에서 항상 오류가 발생하는 문제 수정
- 10569fe: 외부 앱 등록 감지
- eb9804e: 페이북 결제 불가 오류 수정
- 3a6fe27: 우리카드, 라인페이, 알리페이 플러스, 위챗 appScheme 추가
- 7f07c68: SDK 사용 디버그 로그 기록
- 1a05b81: fix: decode URI component in url
- f2e8e97: V3 appScheme 추가
- 9b95279: 삼성페이 appScheme 추가

## 0.4.0-alpha.4

### Minor Changes

- 862ef0e: IssueBillingKeyUI 버그 수정

### Patch Changes

- eb9804e: 페이북 결제 불가 오류 수정
- 3a6fe27: 우리카드, 라인페이, 알리페이 플러스, 위챗 appScheme 추가

## 0.4.0-alpha.3

### Patch Changes

- 10569fe: 외부 앱 등록 감지
- 9b95279: 삼성페이 appScheme 추가

## 0.4.0-alpha.2

### Patch Changes

- f2e8e97: V3 appScheme 추가

## 0.4.0-alpha.1

### Patch Changes

- ecdd4fd: sdkDelegate에서 항상 오류가 발생하는 문제 수정
- 1a05b81: fix: decode URI component in url

## 0.4.0-alpha.0

### Minor Changes

- 4de7219: \* embed content HTML
  - rename PgPayment to PaymentUI
  - fix: pass PaymentUI response via postMessage
- a597a07: \* bypass WebView props
  - fix: decode URL components in success response
  - fix: eslint warning message (#23)

## 0.3.5

### Patch Changes

- 0a24661: 일부 플랫폼에서 결제창이 로딩되지 않던 버그 수정

## 0.3.4

### Patch Changes

- 7b0dccb: request 타입 정정

## 0.3.3

### Patch Changes

- 1362c02: URLSearchParams를 사용하지 않도록 수정

## 0.3.2

### Patch Changes

- 024302d: 의존성 업데이트

## 0.3.1

### Patch Changes

- 49a365e: browser-sdk 업데이트

## 0.3.0

### Minor Changes

- 4f2ad27: ref로 PortoneController 노출

## 0.2.0

### Minor Changes

- 9b30858: WebView ref 추가

## 0.1.6

### Patch Changes

- 7ec9950: 카카오페이 appScheme 추가

## 0.1.5

### Patch Changes

- 11fb105: 네이버페이 앱 링크 허용

## 0.1.4

### Patch Changes

- 01c0c92: @portone/browser-sdk 의존성 수정

## 0.1.3

### Patch Changes

- eeca241: console.log 삭제
