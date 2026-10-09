// Serves the mono stand-in (host.html) on its own origin, so the donation task
// runs cross-origin in an iframe exactly as it does under mono.
//
//   node tests/harness/server.mjs            # http://localhost:3001/
//   HARNESS_PORT=4001 node tests/harness/server.mjs
//
// Start the app itself separately (`pnpm start`, port 3000). Playwright starts
// both (playwright.config.ts `webServer`).
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const port = Number(process.env.HARNESS_PORT ?? 3001)
const hostPage = fileURLToPath(new URL('./host.html', import.meta.url))

createServer(async (req, res) => {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost')
  if (pathname !== '/') {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  res.end(await readFile(hostPage))
}).listen(port, () => {
  console.log(`[harness] mono stand-in on http://localhost:${port}/ (app: ?src=…, ?locale=…)`)
})
