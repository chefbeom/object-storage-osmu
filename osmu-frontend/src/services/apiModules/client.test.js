import test from 'node:test'
import assert from 'node:assert/strict'

import {
  ApiClientError,
  assertValidObjectTagInput,
  assertValidObjectTagPayload,
  buildQuery,
  clearAccessToken,
  clearAuthTokens,
  encodeObjectKey,
  getAccessToken,
  getRefreshToken,
  parseS3ErrorXml,
  setAccessToken,
  setAuthStateListener,
  setAuthTokens,
  setRefreshToken,
} from './client.js'

test('buildQuery skips null, undefined, and empty string parameters', () => {
  assert.equal(buildQuery({}), '')
  assert.equal(buildQuery({ a: '', b: null, c: undefined }), '')
  assert.equal(buildQuery({ bucket: 'demo', limit: 50, empty: '' }), '?bucket=demo&limit=50')
  assert.equal(buildQuery({ deleted: false, count: 0 }), '?deleted=false&count=0')
})

test('encodeObjectKey encodes each slash-separated path segment', () => {
  assert.equal(encodeObjectKey('folder a/sub+dir/file name.txt'), 'folder%20a/sub%2Bdir/file%20name.txt')
})

test('parseS3ErrorXml extracts code, message, and requestId', () => {
  const xml = '<Error><Code>NoSuchKey</Code><Message>Missing &amp; gone</Message><RequestId>req-42</RequestId></Error>'
  assert.deepEqual(parseS3ErrorXml(xml), {
    error: {
      code: 'NoSuchKey',
      message: 'Missing & gone',
      requestId: 'req-42',
    },
  })
  assert.equal(parseS3ErrorXml('not xml'), null)
  assert.equal(parseS3ErrorXml('<Other/>'), null)
})

test('auth token setters and clear helpers notify listener consistently', () => {
  const events = []
  setAuthStateListener((state) => events.push(state))

  setAuthTokens({ accessToken: 'acc-1', refreshToken: 'ref-1' })
  assert.equal(getAccessToken(), 'acc-1')
  assert.equal(getRefreshToken(), 'ref-1')

  setAccessToken('acc-2')
  setRefreshToken('ref-2')
  clearAccessToken('token-expired')
  assert.equal(getAccessToken(), null)
  assert.equal(getRefreshToken(), 'ref-2')

  clearAuthTokens('logout')
  assert.equal(getAccessToken(), null)
  assert.equal(getRefreshToken(), null)
  setAuthStateListener(null)

  assert.equal(events.length, 5)
  assert.equal(events.at(-1).reason, 'logout')
})

test('object tag assertion throws ApiClientError on invalid tags', () => {
  assert.doesNotThrow(() => assertValidObjectTagInput('env=prod'))
  assert.throws(
    () => assertValidObjectTagPayload({ tags: { '': 'bad' } }),
    (error) => error instanceof ApiClientError && error.code === 'VALIDATION_ERROR' && error.status === 400,
  )
})
