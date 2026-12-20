import { createServer } from 'node:http'
import { DEFAULT_HOST, DEFAULT_PORT, parseArgs, parseJsonBody, readBody, sendJson, setCorsHeaders } from './lib/http.mjs'
import { tryHandleAuthRoute } from './routes/authRoutes.mjs'
import { tryHandleDashboardRoute, systemStatus } from './routes/dashboardRoutes.mjs'
import { tryHandleBucketObjectRoute, refreshBucketUsage } from './routes/bucketObjectRoutes.mjs'
import { tryHandleAdminBillingRoute } from './routes/adminBillingRoutes.mjs'
import { handleAdminOperationsRoute } from './routes/adminOperationsRoutes.mjs'
import { createSelfTestRunner } from './selfTest.mjs'

export function createMockApiServer() {
  return createServer((request, response) => {
    void handleRequest(request, response).catch((error) => {
      sendJson(response, 500, { error: { code: 'MOCK_ERROR', message: error.message } })
    })
  })
}

async function handleRequest(request, response) {
  setCorsHeaders(response)
  if (request.method === 'OPTIONS') {
    response.writeHead(204)
    response.end()
    return
  }

  const url = new URL(request.url, `http://${request.headers.host || `${DEFAULT_HOST}:${DEFAULT_PORT}`}`)
  if (!url.pathname.startsWith('/api')) {
    sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'Mock API only serves /api.' } })
    return
  }

  const path = url.pathname.slice('/api'.length) || '/'
  const bodyBuffer = await readBody(request)
  const jsonBody = parseJsonBody(bodyBuffer)

  if (tryHandleAuthRoute(request, response, path, jsonBody, url, { systemStatus, refreshBucketUsage })) return
  if (tryHandleDashboardRoute(request, response, path, url)) return
  if (tryHandleBucketObjectRoute(request, response, path, bodyBuffer, jsonBody, url)) return
  if (tryHandleAdminBillingRoute(request, response, path, jsonBody, url)) return
  handleAdminOperationsRoute(request, response, path, jsonBody, url)
}

const args = parseArgs(process.argv.slice(2))
if (args.selfTest) {
  await createSelfTestRunner(createMockApiServer)()
} else {
  const server = createMockApiServer()
  server.listen(args.port, args.host, () => {
    console.log(`OSMU frontend mock API listening on http://${args.host}:${args.port}/api`)
    console.log('Mock admin login: admin / password')
    console.log('Mock developer login: developer / password')
  })
}
