const MAX_PREVIEW_FILES_PER_DIR = 10

const CATEGORY_META = {
  MEDIA: {
    label: '미디어 · 영상/오디오',
    extensions: new Set(['.mp4', '.mov', '.mkv', '.avi', '.webm', '.mp3', '.wav', '.flac', '.m3u8', '.ts']),
  },
  IMAGE: {
    label: '이미지',
    extensions: new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.ico']),
  },
  DATA: {
    label: '데이터 · 로그/AI',
    extensions: new Set(['.json', '.jsonl', '.csv', '.tsv', '.parquet', '.avro', '.orc', '.ndjson', '.yaml', '.yml', '.xml', '.sql', '.log']),
  },
  DOCUMENT: {
    label: '문서 · 텍스트',
    extensions: new Set(['.pdf', '.md', '.txt', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.html']),
  },
  ARCHIVE: {
    label: '압축 · 바이너리',
    extensions: new Set(['.zip', '.tar', '.gz', '.tgz', '.bz2', '.xz', '.7z', '.jar', '.war', '.bin']),
  },
  OTHER: {
    label: '기타',
    extensions: new Set(),
  },
}

export const CATEGORY_ORDER = ['MEDIA', 'IMAGE', 'DATA', 'DOCUMENT', 'ARCHIVE', 'OTHER']

export function classifyObjectCategory(key, contentType = '') {
  const lowerType = String(contentType || '').trim().toLowerCase()
  const ext = extensionOf(key)

  if (lowerType.startsWith('video/') || lowerType.startsWith('audio/') || CATEGORY_META.MEDIA.extensions.has(ext)) {
    return 'MEDIA'
  }
  if (lowerType.startsWith('image/') || CATEGORY_META.IMAGE.extensions.has(ext)) {
    return 'IMAGE'
  }
  if (lowerType.includes('json')
    || lowerType.includes('csv')
    || lowerType.includes('xml')
    || CATEGORY_META.DATA.extensions.has(ext)) {
    return 'DATA'
  }
  if (lowerType === 'application/pdf'
    || lowerType.startsWith('text/')
    || CATEGORY_META.DOCUMENT.extensions.has(ext)) {
    return 'DOCUMENT'
  }
  if (lowerType.includes('zip')
    || lowerType.includes('gzip')
    || lowerType.includes('tar')
    || lowerType.includes('compressed')
    || CATEGORY_META.ARCHIVE.extensions.has(ext)) {
    return 'ARCHIVE'
  }
  return 'OTHER'
}

export function buildBucketDirectoryTree({
  bucketName = '',
  quotaBytes = 0,
  objects = [],
  prefixes = [],
} = {}) {
  const root = createMutableNode('', '', 0)
  const categoryMap = new Map()
  let totalBytes = 0
  let totalObjects = 0
  let directoryCount = 0
  let maxDepth = 0

  const ensureDirectory = (rawPrefix) => {
    const cleaned = stripLeadingSlashes(String(rawPrefix || '').trim())
    const segments = cleaned.split('/').filter(Boolean)
    let current = root
    let currentPrefix = ''
    for (const segment of segments) {
      currentPrefix += `${segment}/`
      let child = current.children.get(segment)
      if (!child) {
        const depth = current.depth + 1
        child = createMutableNode(segment, currentPrefix, depth)
        current.children.set(segment, child)
        directoryCount += 1
        if (depth > maxDepth) {
          maxDepth = depth
        }
      }
      current = child
    }
    return current
  }

  for (const item of Array.isArray(objects) ? objects : []) {
    if (!item || item.deletedAt || !item.key) continue
    const normalizedKey = stripLeadingSlashes(String(item.key).trim())
    if (!normalizedKey) continue

    const sizeBytes = Math.max(0, Number(item.sizeBytes || 0))
    const lastModifiedAt = item.lastModifiedAt || item.updatedAt || item.createdAt || null
    const contentType = item.contentType || ''
    totalBytes += sizeBytes
    totalObjects += 1

    const categoryCode = classifyObjectCategory(normalizedKey, contentType)
    const category = categoryMap.get(categoryCode) || {
      code: categoryCode,
      label: CATEGORY_META[categoryCode]?.label || categoryCode,
      sizeBytes: 0,
      objectCount: 0,
    }
    category.sizeBytes += sizeBytes
    category.objectCount += 1
    categoryMap.set(categoryCode, category)

    const segments = normalizedKey.split('/')
    if (segments.length === 1) {
      root.directBytes += sizeBytes
      root.directObjects += 1
      root.directFiles.push({
        key: normalizedKey,
        name: segments[0],
        sizeBytes,
        contentType,
        lastModifiedAt,
      })
      updateLastModified(root, lastModifiedAt)
      continue
    }

    let current = root
    let currentPrefix = ''
    for (let index = 0; index < segments.length - 1; index += 1) {
      const segment = segments[index]
      if (!segment) continue
      currentPrefix += `${segment}/`
      let child = current.children.get(segment)
      if (!child) {
        const depth = current.depth + 1
        child = createMutableNode(segment, currentPrefix, depth)
        current.children.set(segment, child)
        directoryCount += 1
        if (depth > maxDepth) {
          maxDepth = depth
        }
      }
      child.totalBytes += sizeBytes
      child.totalObjects += 1
      updateLastModified(child, lastModifiedAt)
      current = child
    }

    const fileName = segments[segments.length - 1]
    if (fileName) {
      current.directBytes += sizeBytes
      current.directObjects += 1
      current.directFiles.push({
        key: normalizedKey,
        name: fileName,
        sizeBytes,
        contentType,
        lastModifiedAt,
      })
      updateLastModified(current, lastModifiedAt)
    } else {
      current.totalObjects = Math.max(0, current.totalObjects - 1)
      totalObjects = Math.max(0, totalObjects - 1)
      category.objectCount = Math.max(0, category.objectCount - 1)
    }
  }

  for (const prefix of Array.isArray(prefixes) ? prefixes : []) {
    if (prefix) ensureDirectory(prefix)
  }

  const categories = Array.from(categoryMap.values())
    .filter((item) => item.objectCount > 0 || item.sizeBytes > 0)
    .map((item) => ({
      ...item,
      sharePercent: calcSharePercent(item.sizeBytes, totalBytes),
    }))
    .sort((a, b) => b.sizeBytes - a.sizeBytes || b.objectCount - a.objectCount || a.code.localeCompare(b.code))

  const rootFiles = sortAndTrimFiles(root.directFiles)
  const directories = Array.from(root.children.values())
    .map((node) => toImmutableNode(node, totalBytes))
    .sort(compareNodes)

  return {
    bucketName,
    quotaBytes: Math.max(0, Number(quotaBytes || 0)),
    totalBytes,
    totalObjects,
    directoryCount,
    maxDepth,
    rootFilesBytes: root.directBytes,
    rootFilesCount: root.directObjects,
    truncated: false,
    categories,
    rootFiles,
    directories,
  }
}

export function normalizeBucketDirectoryTree(raw, fallbackInput = {}) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.directories)) {
    return buildBucketDirectoryTree(fallbackInput)
  }
  const totalBytes = Math.max(0, Number(raw.totalBytes || 0))
  const categories = Array.isArray(raw.categories)
    ? raw.categories.map((item) => ({
      code: item.code || 'OTHER',
      label: item.label || CATEGORY_META[item.code]?.label || item.code || '기타',
      sizeBytes: Math.max(0, Number(item.sizeBytes || 0)),
      objectCount: Math.max(0, Number(item.objectCount || 0)),
      sharePercent: Number.isFinite(Number(item.sharePercent))
        ? Number(item.sharePercent)
        : calcSharePercent(Number(item.sizeBytes || 0), totalBytes),
    }))
    : []

  const rootFiles = Array.isArray(raw.rootFiles)
    ? raw.rootFiles.map(normalizeFilePreview)
    : []

  const directories = raw.directories.map((node) => normalizeNode(node, totalBytes))

  return {
    bucketName: raw.bucketName || fallbackInput.bucketName || '',
    quotaBytes: Math.max(0, Number(raw.quotaBytes ?? fallbackInput.quotaBytes ?? 0)),
    totalBytes,
    totalObjects: Math.max(0, Number(raw.totalObjects || 0)),
    directoryCount: Math.max(0, Number(raw.directoryCount || 0)),
    maxDepth: Math.max(0, Number(raw.maxDepth || 0)),
    rootFilesBytes: Math.max(0, Number(raw.rootFilesBytes || 0)),
    rootFilesCount: Math.max(0, Number(raw.rootFilesCount || 0)),
    truncated: Boolean(raw.truncated),
    categories,
    rootFiles,
    directories,
  }
}

export function findDirectoryNode(directories, targetPrefix) {
  if (!targetPrefix || !Array.isArray(directories)) return null
  for (const node of directories) {
    if (node.prefix === targetPrefix) return node
    const nested = findDirectoryNode(node.children, targetPrefix)
    if (nested) return nested
  }
  return null
}

export function collectAllDirectoryPrefixes(directories) {
  const prefixes = []
  const visit = (nodes) => {
    for (const node of Array.isArray(nodes) ? nodes : []) {
      prefixes.push(node.prefix)
      visit(node.children)
    }
  }
  visit(directories)
  return prefixes
}

export function flattenDirectoryNodes(directories) {
  const nodes = []
  const visit = (list) => {
    for (const node of Array.isArray(list) ? list : []) {
      nodes.push(node)
      visit(node.children)
    }
  }
  visit(directories)
  return nodes
}

export function flattenDirectoryTree(directories, { expandedPrefixes = new Set(), filterText = '' } = {}) {
  const query = String(filterText || '').trim().toLowerCase()
  const rows = []

  const matchesQuery = (node) => {
    if (!query) return true
    if (String(node.name || '').toLowerCase().includes(query)) return true
    if (String(node.prefix || '').toLowerCase().includes(query)) return true
    if (Array.isArray(node.directFiles) && node.directFiles.some((file) => String(file.name || '').toLowerCase().includes(query))) {
      return true
    }
    return false
  }

  const visit = (nodes) => {
    let anyMatched = false
    for (const node of Array.isArray(nodes) ? nodes : []) {
      const childMatched = query ? hasDescendantMatch(node.children, matchesQuery) : false
      const selfMatched = matchesQuery(node)
      if (query && !selfMatched && !childMatched) {
        continue
      }
      anyMatched = true
      const hasChildren = Array.isArray(node.children) && node.children.length > 0
      const isExpanded = query ? childMatched || expandedPrefixes.has(node.prefix) : expandedPrefixes.has(node.prefix)
      rows.push({
        ...node,
        hasChildren,
        isExpanded,
        matched: Boolean(query && selfMatched),
      })
      if (hasChildren && isExpanded) {
        visit(node.children)
      }
    }
    return anyMatched
  }

  visit(directories)
  return rows
}

function hasDescendantMatch(nodes, matchesQuery) {
  for (const node of Array.isArray(nodes) ? nodes : []) {
    if (matchesQuery(node) || hasDescendantMatch(node.children, matchesQuery)) {
      return true
    }
  }
  return false
}

function createMutableNode(name, prefix, depth) {
  return {
    name,
    prefix,
    depth,
    totalBytes: 0,
    totalObjects: 0,
    directBytes: 0,
    directObjects: 0,
    lastModifiedAt: null,
    directFiles: [],
    children: new Map(),
  }
}

function toImmutableNode(node, bucketTotalBytes) {
  const children = Array.from(node.children.values())
    .map((child) => toImmutableNode(child, bucketTotalBytes))
    .sort(compareNodes)
  return {
    name: node.name,
    prefix: node.prefix,
    depth: node.depth,
    totalBytes: node.totalBytes,
    totalObjects: node.totalObjects,
    directBytes: node.directBytes,
    directObjects: node.directObjects,
    sharePercent: calcSharePercent(node.totalBytes, bucketTotalBytes),
    lastModifiedAt: node.lastModifiedAt,
    directFiles: sortAndTrimFiles(node.directFiles),
    children,
  }
}

function normalizeNode(raw, bucketTotalBytes) {
  const totalBytes = Math.max(0, Number(raw.totalBytes || 0))
  return {
    name: raw.name || '',
    prefix: raw.prefix || '',
    depth: Math.max(1, Number(raw.depth || 1)),
    totalBytes,
    totalObjects: Math.max(0, Number(raw.totalObjects || 0)),
    directBytes: Math.max(0, Number(raw.directBytes || 0)),
    directObjects: Math.max(0, Number(raw.directObjects || 0)),
    sharePercent: Number.isFinite(Number(raw.sharePercent))
      ? Number(raw.sharePercent)
      : calcSharePercent(totalBytes, bucketTotalBytes),
    lastModifiedAt: raw.lastModifiedAt || null,
    directFiles: Array.isArray(raw.directFiles) ? raw.directFiles.map(normalizeFilePreview) : [],
    children: Array.isArray(raw.children)
      ? raw.children.map((child) => normalizeNode(child, bucketTotalBytes))
      : [],
  }
}

function normalizeFilePreview(file) {
  return {
    key: file?.key || '',
    name: file?.name || '',
    sizeBytes: Math.max(0, Number(file?.sizeBytes || 0)),
    contentType: file?.contentType || '',
    lastModifiedAt: file?.lastModifiedAt || null,
  }
}

function sortAndTrimFiles(files) {
  return [...files]
    .sort((a, b) => b.sizeBytes - a.sizeBytes || String(a.key).localeCompare(String(b.key)))
    .slice(0, MAX_PREVIEW_FILES_PER_DIR)
}

function compareNodes(a, b) {
  return b.totalBytes - a.totalBytes || b.totalObjects - a.totalObjects || String(a.name).localeCompare(String(b.name))
}

function calcSharePercent(bytes, totalBytes) {
  if (totalBytes <= 0 || bytes <= 0) return 0
  return Math.round((bytes * 1000) / totalBytes) / 10
}

function updateLastModified(node, candidate) {
  if (!candidate) return
  if (!node.lastModifiedAt || String(candidate) > String(node.lastModifiedAt)) {
    node.lastModifiedAt = candidate
  }
}

function stripLeadingSlashes(value) {
  return value.replace(/^\/+/, '')
}

function extensionOf(key) {
  const value = String(key || '')
  const slashIndex = value.lastIndexOf('/')
  const fileName = slashIndex >= 0 ? value.slice(slashIndex + 1) : value
  const dotIndex = fileName.lastIndexOf('.')
  if (dotIndex < 0 || dotIndex === fileName.length - 1) return ''
  return fileName.slice(dotIndex).toLowerCase()
}
