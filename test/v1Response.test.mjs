import vm from 'node:vm'
import {
  isV1Source,
  v1Html,
  baseUrl,
  hyundaiScript,
} from '../lib/commonjs/v1Html.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  paymentResponse,
  redirectResponse,
  inicisResponse,
  isAppReturn,
  niceTransferUrl,
} from '../lib/commonjs/v1Response.js'

const done = 'https://example.org/done'
test('V1 결제는 리디렉션과 브라우저 콜백 모두 네 가지 필드만 전달한다', () => {
  const expected = {
    imp_uid: 'imp',
    merchant_uid: 'order',
    error_code: '001',
    error_msg: 'A+B &=%',
  }
  const response = redirectResponse(
    done +
      '?ref=test&success=true&imp_success=false&paid_amount=12.50&paid_at=3&imp_uid=imp&merchant_uid=order&error_code=001&error_msg=A%2BB+%26%3D%25&custom_data=%5B1%2Cnull%5D',
    done + '?ref=test'
  )
  assert.deepEqual(response, expected)
  assert.deepEqual(
    paymentResponse({
      ...expected,
      success: true,
      imp_success: false,
      paid_amount: 12.5,
      custom_data: [1, null],
      customer_uid: 'customer',
    }),
    expected
  )
  assert.deepEqual(paymentResponse({ imp_uid: null, error_msg: 'cancel' }), {
    imp_uid: null,
    error_msg: 'cancel',
  })
  assert.equal(paymentResponse({ success: true }), undefined)
})

test('V1 결제는 완료 경로에서 새로 받은 주문번호만으로도 응답한다', () => {
  const url = done + '?merchant_uid=order'
  assert.equal(redirectResponse(done + '-extra?imp_uid=imp', done), undefined)
  assert.deepEqual(redirectResponse(url, done, 'order'), {
    merchant_uid: 'order',
  })
  assert.equal(redirectResponse(url, done, 'other'), undefined)
  assert.equal(redirectResponse(url + '&success=true', url, 'order'), undefined)
  assert.equal(
    redirectResponse(done + '?imp_success=true&success=true', done),
    undefined
  )
  assert.deepEqual(redirectResponse(done + '?imp_uid=imp', done), {
    imp_uid: 'imp',
  })
})

test('V1 본인인증의 success는 기존처럼 boolean으로 전달한다', () => {
  for (const success of [true, false]) {
    const url = done + '?success=' + success
    assert.equal(
      redirectResponse(url, done, undefined, 'certification').success,
      success
    )
  }
})

test('Android origin과 iOS frame URL만 허용한다', () => {
  assert.equal(isV1Source(baseUrl), true)
  assert.equal(isV1Source('https://www.mysmilepay.com/v1/'), false)
  assert.equal(isV1Source(new URL(baseUrl).origin), true)
  assert.equal(isV1Source(baseUrl + 'next'), false)
  assert.equal(isV1Source(new URL(baseUrl).origin + '.invalid'), false)
})

test('V1 HTML에서 콜백과 주문 데이터를 보존한다', () => {
  for (const method of ['request_pay', 'certification']) {
    const responses = []
    const request = { merchant_uid: 'A</script>&B' }
    const tierCode = method === 'certification' ? 'tier' : undefined
    const html = v1Html({
      method,
      request,
      userCode: 'imp',
      tierCode,
      redirect: done,
    })
    assert.ok(!html.includes('A</script>'))
    let initialized
    const context = {
      window: {
        ReactNativeWebView: {
          postMessage: (data) => responses.push(JSON.parse(data)),
        },
      },
      location: { href: baseUrl },
      IMP: {
        init: (user) => {
          initialized = user
        },
        agency: (user, tier) => {
          initialized = user + tier
        },
        [method]: (value, callback) =>
          callback({
            merchant_uid: value.merchant_uid,
            redirect: value.m_redirect_url,
          }),
      },
    }
    vm.runInNewContext(html.split('<script>')[1].split('</script>')[0], context)
    assert.equal(initialized, 'imp' + (tierCode ?? ''))
    assert.deepEqual(responses, [
      { response: { merchant_uid: 'A</script>&B', redirect: done } },
    ])
  }
})

test('channelKey와 기존 pg 값을 그대로 브라우저 SDK에 전달한다', () => {
  for (const request of [
    { channelKey: 'channel-key-test' },
    { pg: 'smilepay' },
  ]) {
    const html = v1Html({
      userCode: 'imp',
      method: 'request_pay',
      request,
      redirect: done,
    })
    let received
    vm.runInNewContext(html.split('<script>')[1].split('</script>')[0], {
      location: { href: baseUrl },
      IMP: {
        init() {},
        request_pay(value) {
          received = { ...value }
        },
      },
    })
    assert.deepEqual(received, {
      ...request,
      m_redirect_url: done,
      popup: false,
    })
  }
})

test('완료 URL의 state와 주문번호를 확인하고 빈 응답을 무시한다', () => {
  const redirect = done + '?state=a%2Bb'
  for (const query of [
    '',
    '?state=a%2Bb',
    '?state=a%2Bb&success=unknown',
    '?state=b&imp_uid=imp',
    '?imp_uid=imp',
    '?state=a%2Bb&merchant_uid=other&imp_uid=imp',
  ]) {
    assert.equal(redirectResponse(done + query, redirect, 'order'), undefined)
  }
  assert.equal(
    redirectResponse(
      done + '?imp_uid=imp&state=a%2Bb&merchant_uid=order',
      redirect,
      'order'
    ).imp_uid,
    'imp'
  )
  assert.equal(
    redirectResponse(redirect + '&error_msg=cancel', redirect, 'order')
      .error_msg,
    'cancel'
  )
})

test('기존 쿼리만으로 완료하지 않고 서버가 덮어쓴 거래 결과를 받는다', () => {
  const redirect = done + '?ref=old&merchant_uid=old&imp_uid=placeholder'
  assert.equal(redirectResponse(redirect, redirect), undefined)
  const result = redirectResponse(
    done + '?imp_uid=imp&merchant_uid=order&tag=a&tag=b',
    redirect,
    'order'
  )
  assert.deepEqual(
    { ...result },
    {
      imp_uid: 'imp',
      merchant_uid: 'order',
    }
  )
})

test('V1은 마지막 거래 식별자를 사용하고 마지막 주문번호를 요청과 대조한다', () => {
  const url =
    done + '?imp_uid=old&%69mp_uid=new&merchant_uid=old&merchant_uid=order'
  assert.deepEqual(
    { ...redirectResponse(url, done, 'order') },
    {
      imp_uid: 'new',
      merchant_uid: 'order',
    }
  )
  assert.equal(redirectResponse(url, done, 'old'), undefined)
  assert.equal(
    redirectResponse(url + '&merchant_uid=', done, 'order'),
    undefined
  )
})

test('V1 결제는 마지막 state를 검증하고 마지막 오류 코드만 전달한다', () => {
  const url =
    done +
    '?state=a&state=b&success=true&success=false&imp_success=true&imp_success=false&error_code=old&error_code=F400'
  assert.deepEqual(
    { ...redirectResponse(url, done + '?state=b') },
    {
      error_code: 'F400',
    }
  )
  assert.equal(redirectResponse(url, done + '?state=a'), undefined)
})

test('V1의 잘못된 인코딩은 오류로 처리한다', () => {
  assert.throws(() => redirectResponse(done + '?error_msg=%', done), URIError)
})

test('이니시스 iOS 계좌이체는 최종 앱 스킴의 주문번호와 중첩된 완료 URL을 검사한다', () => {
  const redirect = done + '?state=one'
  for (const delimiter of ['&', '%26']) {
    const url =
      'SHOP://?' +
      [
        'imp_uid=old',
        'imp_uid=imp',
        'merchant_uid=old',
        'merchant_uid=order',
        'm_redirect_url=' + encodeURIComponent(done + '-old'),
        'm_redirect_url=' + encodeURIComponent(redirect),
      ].join(delimiter)
    assert.equal(isAppReturn(url, 'shop'), true)
    assert.equal(isAppReturn(url, 'other'), false)
    assert.deepEqual(inicisResponse(url, redirect, 'order'), {
      imp_uid: 'imp',
      merchant_uid: 'order',
    })
    assert.deepEqual(
      inicisResponse(
        url + delimiter + 'error_code=F400' + delimiter + 'error_msg=A%2BB',
        redirect,
        'order'
      ),
      {
        imp_uid: 'imp',
        merchant_uid: 'order',
        error_code: 'F400',
        error_msg: 'A+B',
      }
    )
    assert.equal(inicisResponse(url, redirect, 'old'), undefined)
    assert.equal(inicisResponse(url, done + '?state=two', 'order'), undefined)
    assert.equal(inicisResponse(url, done + '-other'), undefined)
  }
  assert.equal(
    inicisResponse(
      'shop://imp_uid=imp%26merchant_uid=order%26m_redirect_url=' + done,
      done
    ).imp_uid,
    'imp'
  )
  assert.equal(
    inicisResponse('shop://?m_redirect_url=' + done, done),
    undefined
  )
})

test('NICE 계좌이체 복귀 시 원래 쿼리를 그대로 전달한다', () => {
  const endpoint = 'https://web.nicepay.co.kr/smart/bank/payTrans.jsp'
  const query =
    'callbackparam1=old&callbackparam1=' +
    encodeURIComponent(endpoint) +
    '&result=a%2Bb%26c'
  for (const payload of [query, encodeURIComponent(query)]) {
    assert.equal(
      niceTransferUrl('SHOP://?' + payload, 'shop'),
      endpoint + '?' + query
    )
  }
  assert.equal(niceTransferUrl('other://?' + query, 'shop'), undefined)
})

test('NICE 복귀 주소가 없거나 신뢰할 수 없는 링크는 무시한다', () => {
  for (const query of [
    'returnURL=shop%3A%2F%2F&callbackfunc=shop',
    'bankpaycode=000&bankpayvalue=value&callbackparam2=tid',
    'callbackparam1=https://web.nicepay.co.kr.other.example/path',
    'callbackparam1=http://web.nicepay.co.kr/path',
    'callbackparam1=https://web.nicepay.co.kr@other.example/path',
    'callbackparam1=https://web.nicepay.co.kr/path&callbackparam1=other',
    'callbackparam1=%',
  ]) {
    assert.equal(niceTransferUrl('shop://?' + query, 'shop'), undefined)
  }
})

test('현대카드 지정 페이지에서만 서명 완료 후 자동 제출을 막는다', () => {
  const page =
    'https://ansimclick.hyundaicard.com/mobile3/MBITFX500.jsp;session'
  for (const href of [
    page,
    'https://example.org',
    page.replace('jsp;', 'jsp2;'),
  ]) {
    const calls = []
    const signFlag = { value: 'N' }
    const window = { doSignCheck: (value) => calls.push(value) }
    vm.runInNewContext(hyundaiScript, {
      window,
      location: { href },
      document: { Reg_Form: { signFlag } },
    })
    window.doSignCheck(1)
    signFlag.value = 'Y'
    window.doSignCheck(2)
    assert.deepEqual(calls, href === page ? [1] : [1, 2])
  }
})

test('이니시스 가상계좌 발급 결과에서 결제 완료 상태를 추론하지 않는다', () => {
  const redirect = done + '?state=one'
  const response = redirectResponse(
    redirect + '&merchant_uid=order&imp_uid=imp&imp_success=true',
    redirect,
    'order'
  )
  assert.deepEqual(
    { ...response },
    {
      merchant_uid: 'order',
      imp_uid: 'imp',
    }
  )
})

test('NICE V2 취소 응답에 없는 성공 플래그를 추가하지 않는다', () => {
  const response = redirectResponse(
    done +
      '?merchant_uid=order&imp_uid=imp&error_code=F400&error_msg=%5BI002%5D+cancel',
    done,
    'order'
  )
  assert.deepEqual(
    { ...response },
    {
      merchant_uid: 'order',
      imp_uid: 'imp',
      error_code: 'F400',
      error_msg: '[I002] cancel',
    }
  )
})
