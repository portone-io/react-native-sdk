const assert = require('node:assert/strict')
const { test } = require('node:test')
const { runInNewContext } = require('node:vm')
const { sdkScript } = require('../src/sdkScript.ts')
const { toError } = require('../src/toError.ts')

async function runScript(method, ui, sdk) {
  const html = sdkScript(method, { paymentId: 'test' }, ui)
  const messages = []
  let start
  const window = {
    PortOne: sdk,
    ReactNativeWebView: {
      postMessage: (data) => messages.push(JSON.parse(data)),
    },
  }
  const document = {
    addEventListener(event, listener) {
      if (event === 'DOMContentLoaded') start = listener
    },
    getElementById: () => ({ setAttribute() {} }),
  }
  runInNewContext(html.match(/<script>(.*?)<\/script>/s)[1], {
    window,
    document,
    Error,
  })
  await start()
  return messages
}

const paymentUI = { uiType: 'PAYPAL_SPB', callbackPrefix: 'Payment' }

for (const [method, ui] of [
  ['requestPayment', undefined],
  ['loadPaymentUI', paymentUI],
]) {
  test(`${method} reports a missing browser SDK once`, async () => {
    const messages = await runScript(method, ui)
    assert.equal(messages.length, 1)
    const error = toError(messages[0].error)
    assert.ok(error instanceof Error)
    assert.equal(error.code, 'BrowserSdkLoadFailed')
    assert.ok(error.message)
  })

  test(`${method} preserves browser SDK errors`, async () => {
    const error = Object.assign(new Error('denied'), { code: 'BadRequest' })
    const messages = await runScript(method, ui, {
      [method]: () => Promise.reject(error),
    })
    assert.deepEqual(messages, [
      { error: { code: 'BadRequest', message: 'denied' } },
    ])
  })
}

test('synchronous SDK errors are distinct from load failures', async () => {
  const messages = await runScript('requestPayment', undefined, {
    requestPayment() {
      throw new Error('invalid request')
    },
  })
  assert.deepEqual(messages, [{ error: { message: 'invalid request' } }])
})

test('UI failures are still sent to onComplete', async () => {
  const messages = await runScript('loadPaymentUI', paymentUI, {
    loadPaymentUI: async (_, callbacks) =>
      callbacks.onPaymentFail({ code: 'PGProviderError' }),
  })
  assert.deepEqual(messages, [{ response: { code: 'PGProviderError' } }])
})
