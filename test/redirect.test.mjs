import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { redirectResponse } from '../lib/commonjs/v1Response.js'

mock.module('react-native')
mock.module('react-native-webview')
const { onShouldStartLoadWithRequest } =
  await import('../lib/commonjs/SdkDelegate.js')

function v2(query) {
  const responses = []
  const errors = []
  const allow = onShouldStartLoadWithRequest(
    { url: 'portone://blank?' + query },
    {
      onComplete: (response) => responses.push(response),
      onError: (error) => errors.push(error),
    }
  )
  assert.equal(allow, false)
  return { responses, errors }
}

test('V1과 V2는 구분자를 먼저 분리하고 같은 방식으로 한 번만 디코딩한다', () => {
  const done = 'https://example.org/done'
  const query =
    'imp_uid=first&imp_uid=a==?b&flag&error_code=&%65rror_msg=A+B%20C%2B%26%3D%2520%23&%ED%82%A4=value#ignore&imp_uid=wrong'
  const expected = {
    imp_uid: 'a==?b',
    error_code: '',
    error_msg: 'A B C+&=%20#',
  }
  assert.deepEqual(redirectResponse(done + '?' + query, done), expected)
  assert.deepEqual(v2(query), {
    responses: [{ ...expected, 키: 'value' }],
    errors: [],
  })
})

test('V2 결제·빌링키·발급 및 결제·본인인증 결과를 문자열로 보존한다', () => {
  for (const response of [
    { txId: 'tx', paymentId: '001', paymentToken: 'a+b/c==' },
    { billingKey: 'a+b/c==', billingIssueToken: '%2B' },
    { txId: 'tx', paymentId: 'order', billingKey: 'a/b+c==' },
    { identityVerificationId: 'id', identityVerificationTxId: 'a=b' },
    { code: '001', message: '결제 취소', pgMessage: 'A+B & C' },
    { success: 'false', paid_amount: '123', custom_data: '[]' },
  ]) {
    const query = new URLSearchParams(response).toString()
    assert.deepEqual(v2(query), { responses: [response], errors: [] })
  }
})

test('V2는 중복된 식별자와 토큰의 마지막 값을 사용한다', () => {
  for (const key of [
    'txId',
    'paymentId',
    'paymentToken',
    'billingKey',
    'billingIssueToken',
    'identityVerificationId',
    'identityVerificationTxId',
  ]) {
    assert.deepEqual(v2(key + '=old&' + key + '=new%2Bvalue=='), {
      responses: [{ [key]: 'new+value==' }],
      errors: [],
    })
  }
  assert.deepEqual(v2('txId=a&%74xId=b'), {
    responses: [{ txId: 'b' }],
    errors: [],
  })
})

test('V2는 마지막 거래 유형과 오류 코드를 onComplete로 전달한다', () => {
  const query =
    'transactionType=PAYMENT&transactionType=IDENTITY_VERIFICATION&code=&code=failed'
  assert.deepEqual(v2(query), {
    responses: [{ transactionType: 'IDENTITY_VERIFICATION', code: 'failed' }],
    errors: [],
  })
})

test('V2의 잘못된 인코딩은 onError로만 전달한다', () => {
  for (const query of ['message=%E0%A4', '%=value']) {
    const { responses, errors } = v2(query)
    assert.equal(responses.length, 0)
    assert.equal(errors.length, 1)
    assert.ok(errors[0] instanceof Error)
  }
})
