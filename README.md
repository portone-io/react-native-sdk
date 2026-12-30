# PortOne SDK for React Native

React Native 환경에서 포트원 V1·V2 결제 시스템에 연동하기 위한 SDK입니다.

## V1과 V2 함께 사용하기

`@portone/browser-sdk/v1`을 제공하는 브라우저 패키지가 필요합니다.
로컬 개발 시 `browser-sdk/packages/browser-sdk`에서 빌드한 패키지를 연결하세요.
기존 기본 import 경로와 `/v2`는 같은 V2 API를 제공합니다.

```tsx
import * as V1 from '@portone/react-native-sdk/v1'
import * as V2 from '@portone/react-native-sdk/v2'

;<V1.Payment
  key={orderId}
  userCode={userCode}
  request={{
    channelKey,
    merchant_uid: orderId,
    amount: 1000,
    name: '주문',
    pay_method: 'card',
    app_scheme: 'myapp',
  }}
  onComplete={handleResponse}
  onError={handleError}
/>
```

`iamport-react-native`의 `IMP.Payment`와 `IMP.Certification`은 각각 `V1.Payment`와
`V1.Certification`으로 옮깁니다. `data` 대신 `request`, `callback` 대신 `onComplete`를 사용합니다.
빌링키 요청은 `V1.Payment`에 `customer_uid`를 포함한 해당 거래의 요청 타입을 전달합니다.
WebView를 처음 열 때 요청이 고정됩니다. 새 거래마다 다른 `key`를 사용하고 앱에는 복귀 스킴을 등록하세요.

`tierCode`를 함께 지정하면 에이전시로 초기화합니다. 팝업은 지원하지 않으며 모바일 완료 URL은 SDK가 기본으로 채웁니다.

### V1 결제 응답

`V1.Payment`의 `onComplete`는 리디렉션과 브라우저 SDK 콜백 모두
[공식 리디렉션 문서](https://developers.portone.io/opi/ko/integration/start/v1/auth?v=v1)의
`imp_uid`, `merchant_uid`, `error_code`, `error_msg` 중 수신한 항목만 전달합니다.
`success`, `imp_success`, 결제 금액과 사용자 지정 쿼리는 응답에 포함되지 않습니다.

일반 리디렉션에서 네 항목이 모두 생략되면 `onComplete`에 빈 객체가 전달됩니다.
실패 시 `error_code`와 `error_msg`를 확인하세요. 주문번호만 반환될 수 있고
가상계좌는 입금 전에도 발급이 완료될 수 있습니다. 상품을 제공하기 전에 서버에서
거래를 조회해 주문번호, 금액과 결제 상태를 확인하세요.

### V1 결제 앱 복귀와 채널 선택

- `userCode`에는 V1 가맹점 식별코드를 사용합니다. 상점 ID와 구분하세요.
  채널은 `request.channelKey`로 지정합니다. 기존 `pg` 방식도 사용할 수 있습니다.
- 외부 앱은 직접 실행하므로 결제 앱 목록을 `LSApplicationQueriesSchemes`나
  `<queries>`에 등록할 필요가 없습니다. 가맹점 앱의 복귀 스킴은 등록하고
  `app_scheme`에 같은 값을 전달하세요.
- NICE와 이니시스 실시간 계좌이체에는 `pay_method: 'trans'`를 사용하세요.
  NICE 구모듈은 BankPay 복귀 링크가 React Native `Linking`의 `url` 이벤트로 전달되어야 합니다.
  iOS 이니시스는 앱 복귀 후 최종 화면의 안내에 따라 진행해야 콜백이 호출됩니다.
- iOS에서는 스마일페이 앱으로 로그인하도록 안내하세요.
  기존 `iamport-react-native`의 스마일페이 전용 쿠키 처리를 지원하지 않아
  WebView에서 웹 로그인이 제한될 수 있습니다.
- 사용자 지정 `m_redirect_url`은 HTTP(S) URL을 사용하세요. React Native SDK는 지정한 URL을
  브라우저 SDK에 그대로 전달합니다. 복귀 시에는 완료 URL의 경로와 지정한 `state`를 확인합니다.
  다른 쿼리 값은 복귀 과정에서 바뀌거나 생략될 수 있습니다.
  응답에 `merchant_uid`가 있으면 요청의 주문번호와 비교합니다.

### V1·V2 리디렉션 쿼리

SDK는 쿼리의 키와 값을 한 번만 디코딩합니다. `+`와 `%20`은 공백으로, `%2B`는 `+`로 읽습니다.
값에 포함된 `=`와 `?`는 보존하고 `#` 뒤의 프래그먼트는 제외합니다.
같은 키가 여러 번 나오면 마지막 값을 사용합니다. 인코딩이 잘못된 경우 `onError`를 호출합니다.
V1 본인인증에서는 `success`의 `true`와 `false`를 불리언으로 변환하고 나머지 쿼리 값은 문자열로 전달합니다.
V1은 이니시스 iOS 계좌이체에서도 마지막 `merchant_uid`를 요청 주문번호와 비교합니다.

## 의존성

Node.js v18을 지원하며, Expo 51.0.38과 react-native-webview 13.8.6 환경에서
테스트되었습니다.

## 기술 지원

- tech.support@portone.io

## 설치 (Expo 사용)

1. Expo CLI를 사용해 @portone/react-native-sdk와 의존성인 react-native-webview를 설치합니다.

```shell
npx expo install @portone/react-native-sdk react-native-webview
```

2. TypeScript를 사용하시는 경우 @portone/browser-sdk를 devDependencies에
   추가합니다.

```shell
npm install --save-dev @portone/browser-sdk
yarn add -D @portone/browser-sdk
```

3. TypeScript를 사용하시는 경우 `tsconfig.json`에 다음 항목을 추가 혹은
   수정합니다.

```json
"compilerOptions": {
  "module": "NodeNext",
  "moduleResolution": "NodeNext"
}
```

## 설치 (Expo 미사용)

1. @portone/react-native-sdk와 의존성인 react-native-webview를 설치합니다.

```shell
npm install --save @portone/react-native-sdk react-native-webview
yarn add @portone/react-native-sdk react-native-webview
```

2. ios 서브디렉토리에서 pod를 사용해 react-native-webview에 필요한 네이티브
   의존성을 링킹힙니다.

```sh
pod install
```

3. TypeScript를 사용하시는 경우 @portone/browser-sdk를 devDependencies에
   추가합니다.

```shell
npm install --save-dev @portone/browser-sdk
yarn add -D @portone/browser-sdk
```

4. TypeScript를 사용하시는 경우 `tsconfig.json`에 다음 항목을 추가 혹은
   수정합니다.

```json
"compilerOptions": {
  "module": "NodeNext",
  "moduleResolution": "NodeNext"
}
```

## 사용법

```js
import {
  IdentityVerification,
  IssueBillingKey,
  IssueBillingKeyAndPay,
  Payment,
  IssueBillingKeyUI,
  PaymentUI,
} from '@portone/react-native-sdk'

<Payment request={/* ... */} />
```

세부 사용법과 관련하여
[React Native 포트원 샘플 프로젝트](https://github.com/portone-io/portone-sample/tree/main/react-native)
및
[React Native Expo 포트원 샘플 프로젝트](https://github.com/portone-io/portone-sample/tree/main/react-native-expo)를
참고하실 수 있습니다.

---

Made with
[create-react-native-library](https://github.com/callstack/react-native-builder-bob)

Packages under _portone-io/react-native-sdk_ are primarily distributed under the
terms of both the [Apache License (Version 2.0)] and the [MIT license]. See
[COPYRIGHT] for details.

[MIT license]: LICENSE-MIT
[Apache License (Version 2.0)]: LICENSE-APACHE
[COPYRIGHT]: COPYRIGHT
