import { request } from './client.js'

export function getAccessKeys() {
  return request('/access-keys')
}

export function createAccessKey(payload) {
  return request('/access-keys', {
    method: 'POST',
    body: payload,
  })
}

export function deleteAccessKey(keyId) {
  return request(`/access-keys/${encodeURIComponent(keyId)}`, {
    method: 'DELETE',
  })
}

export function bulkDisableAccessKeys(keyIds) {
  return request('/access-keys/bulk-disable', {
    method: 'POST',
    body: { keyIds },
  })
}

export function rotateAccessKey(keyId) {
  return request(`/access-keys/${encodeURIComponent(keyId)}/rotate`, {
    method: 'POST',
  })
}
