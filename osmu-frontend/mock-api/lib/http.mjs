export const DEFAULT_HOST = '127.0.0.1'

export const DEFAULT_PORT = 8080

export const BYTES_PER_GIB = 1024 ** 3

export function parseMultipartUpload(buffer, contentType) {
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType)
  if (!boundaryMatch) {
    return {}
  }
  const text = buffer.toString('utf8')
  const bodyBoundary = /^--([^\r\n]+)/.exec(text)?.[1]
  const boundary = bodyBoundary || boundaryMatch[1] || boundaryMatch[2]
  const parts = multipartParts(text, boundary)
  return {
    key: parts.key?.body || '',
    tags: parts.tags?.body || '',
    fileName: parts.file?.fileName || '',
    content: parts.file?.body || '',
  }
}


export function multipartParts(text, boundary) {
  const parts = {}
  for (const rawPart of text.split(`--${boundary}`)) {
    const trimmed = rawPart.replace(/^\r?\n/, '').replace(/\r?\n$/, '')
    if (!trimmed || trimmed === '--') {
      continue
    }
    const separator = trimmed.search(/\r?\n\r?\n/)
    if (separator < 0) {
      continue
    }
    const separatorMatch = /\r?\n\r?\n/.exec(trimmed)
    if (!separatorMatch) {
      continue
    }
    const headerText = trimmed.slice(0, separator)
    const bodyStart = separatorMatch.index + separatorMatch[0].length
    const body = trimmed.slice(bodyStart).replace(/\r?\n--$/, '')
    const name = /name="?([^";\r\n]+)"?/i.exec(headerText)?.[1]
    if (!name) {
      continue
    }
    parts[name] = {
      body: body.replace(/\r?\n$/, ''),
      fileName: /filename="?([^";\r\n]+)"?/i.exec(headerText)?.[1] || '',
    }
  }
  return parts
}


export function parseTags(value = '') {
  return Object.fromEntries(value.split(',').map((pair) => pair.trim()).filter(Boolean).map((pair) => {
    const [key, ...rest] = pair.split('=')
    return [key.trim(), rest.join('=').trim()]
  }).filter(([key]) => key))
}


export function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = []
    request.on('data', (chunk) => chunks.push(chunk))
    request.on('end', () => resolve(Buffer.concat(chunks)))
    request.on('error', reject)
  })
}


export function parseJsonBody(buffer) {
  if (!buffer.length) return {}
  try {
    return JSON.parse(buffer.toString('utf8'))
  } catch {
    return {}
  }
}


export function sendJson(response, status, payload) {
  setCorsHeaders(response)
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(payload))
}


export function sendCsv(response, filename, payload) {
  setCorsHeaders(response)
  response.writeHead(200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`,
  })
  response.end(payload)
}


export function setCorsHeaders(response) {
  response.setHeader('Access-Control-Allow-Origin', '*')
  response.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Amz-Date, X-Amz-Content-Sha256')
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
  response.setHeader('Access-Control-Expose-Headers', 'ETag, X-Request-Id')
}


export function apiData(data) {
  return { data }
}


export function apiItems(items) {
  return { items }
}


export function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}


export function parseArgs(argv) {
  const args = { host: DEFAULT_HOST, port: DEFAULT_PORT, selfTest: false }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--self-test') args.selfTest = true
    if (arg === '--host') args.host = argv[++index] || args.host
    if (arg === '--port') args.port = Number(argv[++index] || args.port)
  }
  return args
}

