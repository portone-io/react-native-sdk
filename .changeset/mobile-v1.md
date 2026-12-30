---
'@portone/react-native-sdk': minor
---

V1 지원을 추가합니다.

`V1.Payment`의 `onComplete`는 리디렉션과 브라우저 SDK 콜백 모두 `imp_uid`, `merchant_uid`, `error_code`, `error_msg` 중 수신한 항목만 반환합니다. 최종 결제 상태는 서버에서 조회하세요.

V1 요청 시 `m_redirect_url`에서 결과 전용 키인 `success`, `imp_success`, `error_code`, `error_msg`, `imp_uid`를 제거합니다. URL에 서명하는 경우 이 키들을 제외한 뒤 서명하세요.

V1과 V2의 리디렉션 쿼리 처리를 통일합니다. V2에서 `+`는 공백으로 읽고
값에 포함된 `=`와 `?`를 보존합니다. 중복된 쿼리 키는 마지막 값을 사용합니다.
V1과 V2 모두 브라우저 SDK 로드 실패 시 `SdkLoadFailed`, 리디렉션 쿼리의 인코딩이 잘못된 경우 `SdkRedirectParseFailed`를 `onError`로 전달합니다. 두 오류는 `isSdkError()`로 구분할 수 있습니다.
