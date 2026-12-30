import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildBucketDirectoryTree,
  classifyObjectCategory,
  collectAllDirectoryPrefixes,
  findDirectoryNode,
  flattenDirectoryTree,
  normalizeBucketDirectoryTree,
} from './directoryTree.js'

test('classifyObjectCategory maps common mime types and extensions', () => {
  assert.equal(classifyObjectCategory('videos/raw/demo.mp4', 'video/mp4'), 'MEDIA')
  assert.equal(classifyObjectCategory('images/banner.webp', 'application/octet-stream'), 'IMAGE')
  assert.equal(classifyObjectCategory('datasets/train.parquet', ''), 'DATA')
  assert.equal(classifyObjectCategory('docs/spec.pdf', 'application/pdf'), 'DOCUMENT')
  assert.equal(classifyObjectCategory('releases/app.tar.gz', ''), 'ARCHIVE')
  assert.equal(classifyObjectCategory('blobs/unknown.xyz', 'application/octet-stream'), 'OTHER')
})

test('buildBucketDirectoryTree aggregates nested directories, root files, and skips deleted items', () => {
  const tree = buildBucketDirectoryTree({
    bucketName: 'osmu-demo-media',
    quotaBytes: 4096,
    objects: [
      { key: 'videos/raw/a.mp4', sizeBytes: 400, contentType: 'video/mp4', lastModifiedAt: '2026-12-01T00:00:00Z' },
      { key: 'videos/raw/b.mp4', sizeBytes: 300, contentType: 'video/mp4', lastModifiedAt: '2026-12-05T00:00:00Z' },
      { key: 'videos/encoded/c.mp4', sizeBytes: 200, contentType: 'video/mp4', lastModifiedAt: '2026-12-02T00:00:00Z' },
      { key: 'datasets/train.parquet', sizeBytes: 100, contentType: 'application/octet-stream', lastModifiedAt: '2026-12-03T00:00:00Z' },
      { key: 'README.md', sizeBytes: 50, contentType: 'text/markdown', lastModifiedAt: '2026-12-01T00:00:00Z' },
      { key: 'videos/raw/deleted.mp4', sizeBytes: 999, contentType: 'video/mp4', deletedAt: '2026-12-06T00:00:00Z' },
    ],
    prefixes: ['archives/2026/'],
  })

  assert.equal(tree.totalBytes, 1050)
  assert.equal(tree.totalObjects, 5)
  assert.equal(tree.directoryCount, 6)
  assert.equal(tree.maxDepth, 2)
  assert.equal(tree.rootFilesCount, 1)
  assert.equal(tree.rootFilesBytes, 50)
  assert.equal(tree.directories[0].prefix, 'videos/')
  assert.equal(tree.directories[0].totalBytes, 900)
  assert.equal(tree.directories[0].children[0].prefix, 'videos/raw/')
  assert.equal(tree.directories[0].children[0].directBytes, 700)
  assert.ok(findDirectoryNode(tree.directories, 'archives/2026/'))
  assert.deepEqual(
    tree.categories.map((c) => c.code),
    ['MEDIA', 'DATA', 'DOCUMENT'],
  )
})

test('flattenDirectoryTree respects expansion and reveals ancestor paths when filtering', () => {
  const tree = buildBucketDirectoryTree({
    bucketName: 'demo',
    objects: [
      { key: 'videos/raw/clip.mp4', sizeBytes: 100, contentType: 'video/mp4' },
      { key: 'docs/guide.md', sizeBytes: 50, contentType: 'text/markdown' },
    ],
  })

  const collapsed = flattenDirectoryTree(tree.directories, { expandedPrefixes: new Set() })
  assert.deepEqual(collapsed.map((n) => n.prefix), ['videos/', 'docs/'])

  const expanded = flattenDirectoryTree(tree.directories, {
    expandedPrefixes: new Set(collectAllDirectoryPrefixes(tree.directories)),
  })
  assert.deepEqual(expanded.map((n) => n.prefix), ['videos/', 'videos/raw/', 'docs/'])

  const filtered = flattenDirectoryTree(tree.directories, { expandedPrefixes: new Set(), filterText: 'clip.mp4' })
  assert.deepEqual(filtered.map((n) => n.prefix), ['videos/', 'videos/raw/'])
  assert.equal(filtered[0].isExpanded, true)

  const normalized = normalizeBucketDirectoryTree(null, { bucketName: 'fallback', prefixes: ['logs/'] })
  assert.equal(normalized.bucketName, 'fallback')
  assert.equal(normalized.directoryCount, 1)
})
