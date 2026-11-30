---
'@portone/react-native-sdk': patch
---

`IssueBillingKeyUI`의 `updateRequest`가 결제 UI용 갱신 함수(`updateLoadPaymentUIRequest`)를 호출해 요청이 갱신되지 않던 문제를 수정합니다. 갱신한 요청에도 처음 요청과 같은 `redirectUrl`을 넣습니다.
