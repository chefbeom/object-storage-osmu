import { buildQuery, request, textRequest } from './client.js'

export function getBuckets() {
  return request('/buckets')
}

export function getBucketDirectoryTree(bucketName) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/directory-tree`)
}

export function createBucket(payload) {
  return request('/buckets', {
    method: 'POST',
    body: payload,
  })
}

export function deleteBucket(bucketName) {
  return request(`/buckets/${encodeURIComponent(bucketName)}`, {
    method: 'DELETE',
  })
}

export function syncBucketUsage(bucketName) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/sync`, {
    method: 'POST',
  })
}

export function getBucketLifecycleS3Xml(bucketName) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/lifecycle`)
}

export function putBucketLifecycleS3Xml(bucketName, xml) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/lifecycle`, {
    method: 'PUT',
    body: { xml },
  })
}

export function deleteBucketLifecycleS3Xml(bucketName) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/lifecycle`, {
    method: 'DELETE',
  })
}

export function getBucketVersioning(bucketName) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/versioning`)
}

export function putBucketVersioning(bucketName, status) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/versioning`, {
    method: 'PUT',
    body: { status },
  })
}

export function getBucketTags(bucketName) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/tags`)
}

export function putBucketTags(bucketName, tags) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/tags`, {
    method: 'PUT',
    body: { tags },
  })
}

export function deleteBucketTags(bucketName) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/tags`, {
    method: 'DELETE',
  })
}

export function getBucketTagsS3Xml(bucketName) {
  return textRequest(`/s3/${encodeURIComponent(bucketName)}?tagging`, {
    headers: { Accept: 'application/xml' },
  })
}

export function putBucketTagsS3Xml(bucketName, xml) {
  return textRequest(`/s3/${encodeURIComponent(bucketName)}?tagging`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/xml' },
    body: xml,
  })
}

export function deleteBucketTagsS3Xml(bucketName) {
  return textRequest(`/s3/${encodeURIComponent(bucketName)}?tagging`, {
    method: 'DELETE',
  })
}

export function getBucketPermissions(bucketName) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/permissions`)
}

export function grantBucketPermissions(bucketName, payload) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/permissions`, {
    method: 'POST',
    body: payload,
  })
}

export function revokeBucketPermission(bucketName, permissionId) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/permissions/${encodeURIComponent(permissionId)}`, {
    method: 'DELETE',
  })
}

export function getStorageProfiles() {
  return request('/storage-profiles')
}

export function getStorageProfileRequests(filters = {}) {
  return request(`/storage-profile-requests${buildQuery({
    bucketName: filters.bucketName,
    cursor: filters.cursor,
    limit: filters.limit || 50,
  })}`)
}

export function getBucketStorageProfile(bucketName) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/storage-profile`)
}

export function createStorageProfileRequest(bucketName, payload) {
  return request(`/buckets/${encodeURIComponent(bucketName)}/storage-profile-requests`, {
    method: 'POST',
    body: payload,
  })
}
