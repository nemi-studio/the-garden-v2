import { existsSync } from 'node:fs'
import { defineConfig, type Plugin, type ViteDevServer } from 'vite'

/**
 * `.env.local` into `process.env`, for the dev endpoint only.
 *
 * Vite loads env files into `import.meta.env` and exposes ONLY `VITE_`-prefixed names to
 * the client — which is the right default and is also why it does not help here: the
 * endpoint is server code and reads `process.env.ANTHROPIC_API_KEY`. So the file is loaded
 * into the Node process the dev server runs in, where the middleware can see it and the
 * browser cannot.
 *
 * `process.loadEnvFile` is built in (Node 20.6+), so this is not a dependency. An
 * already-exported variable wins: `ANTHROPIC_API_KEY=… npm run dev` must use the key you
 * just typed rather than silently substituting a stale one from a file you forgot about.
 *
 * The key never reaches the bundle — nothing under `src/` imports `api/`, and
 * `tools/nokeys.mjs` greps the built artifact on every `npm run build` to prove it rather
 * than assume it.
 */
function loadLocalEnv(): string[] {
  const read: string[] = []
  for (const name of ['.env.local', '.env']) {
    if (!existsSync(name)) continue
    const before = new Map(Object.entries(process.env))
    try {
      process.loadEnvFile(name)
    } catch {
      continue
    }
    for (const [k, v] of before) process.env[k] = v
    read.push(name)
  }
  return read
}

/**
 * THE ONE ENDPOINT, LOCALLY.
 *
 * In production `api/garden.ts` is an Edge Function and Vercel routes `/api/garden` to it.
 * The dev server has no such router, so this adapts Node's `req`/`res` to the standard
 * `Request`/`Response` the handler already speaks.
 *
 * It is an ADAPTER and not a second implementation, and that distinction is the whole
 * point: the handler is loaded through `ssrLoadModule`, so what runs here is the same file
 * that runs in production and the same file `tests/endpoint.test.ts` calls directly. Three
 * call sites, one implementation, nothing to drift.
 *
 * The key comes from the environment exactly as it does in production. Without it the
 * endpoint returns its `no-key` reason and the entry page says so — which is the correct
 * local experience for someone who has not set one, rather than a crash or a silence.
 */
function gardenerEndpoint(): Plugin {
  return {
    name: 'garden:api',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      const envFiles = loadLocalEnv()
      // Says whether a key is PRESENT and never anything about its value — not a prefix,
      // not a length. The only two answers this server gives about a secret.
      const hasKey = typeof process.env.ANTHROPIC_API_KEY === 'string' && process.env.ANTHROPIC_API_KEY !== ''
      server.config.logger.info(
        `  \x1b[32m➜\x1b[0m  gardener: ANTHROPIC_API_KEY ${hasKey ? 'present' : 'ABSENT'}` +
          (envFiles.length ? ` (from ${envFiles.join(', ')})` : ' (environment only)'),
      )

      server.middlewares.use('/api/garden', async (req, res) => {
        try {
          const mod = (await server.ssrLoadModule('/api/garden.ts')) as {
            handleGardenRequest: (r: Request) => Promise<Response>
          }

          const chunks: Buffer[] = []
          for await (const c of req) chunks.push(c as Buffer)
          const body = Buffer.concat(chunks)

          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === 'string') headers.set(k, v)
            else if (Array.isArray(v)) headers.set(k, v.join(', '))
          }
          // The dev server is one machine talking to itself, so there is no forwarded-for
          // header and the rate limiter would see every request as one caller called
          // "unknown". Which is correct — and it is why `--rate` is not a thing to tune
          // here: local behaviour should look like production's, including the limit.
          const method = req.method ?? 'GET'
          const request = new Request(`http://localhost${req.url ?? '/'}`, {
            method,
            headers,
            body: method === 'GET' || method === 'HEAD' ? undefined : body,
          })

          const response = await mod.handleGardenRequest(request)
          res.statusCode = response.status
          response.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (e) {
          // The handler itself never throws (see its header), so reaching here means the
          // module would not load — a syntax error, a bad import. Say which, because the
          // only person who ever sees this is the one who just broke it.
          res.statusCode = 500
          res.setHeader('content-type', 'application/json')
          res.end(
            JSON.stringify({
              ok: false,
              reasons: [{ code: 'dev-handler', message: `The dev endpoint failed to load: ${(e as Error).message}` }],
            }),
          )
        }
      })
    },
  }
}

/**
 * THE SHORT-LINK ENDPOINT, in dev — `/api/link` and `/g/<id>`.
 *
 * The same adapter as above and for the same reason: `api/link.ts` speaks
 * `Request → Response`, so what runs here is the file that runs in production and the file
 * `tests/link.test.ts` calls directly. Three call sites, one implementation.
 *
 * `/g/<id>` is rewritten to `/api/link?id=<id>` exactly as `vercel.json` rewrites it, so the
 * one thing this middleware must not do — invent a second routing rule — it does not.
 *
 * With no store in the environment the endpoint answers `no-store` and Copy link falls back
 * to the long URL, which is the correct local experience for someone who has not run
 * `vercel env pull` rather than a crash or a silence.
 */
function shortLinkEndpoint(): Plugin {
  return {
    name: 'garden:link',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      // Described structurally rather than imported from `node:http`: this project carries no
      // `@types/node`, and these are the only four members either half of the pair is asked for.
      type Req = AsyncIterable<Buffer> & {
        method?: string
        url?: string
        headers: Record<string, string | string[] | undefined>
      }
      type Res = { statusCode: number; setHeader(n: string, v: string): void; end(c?: Buffer | string): void }

      const handle = async (req: Req, res: Res, url: string): Promise<void> => {
        try {
          const mod = (await server.ssrLoadModule('/api/link.ts')) as {
            handleLinkRequest: (r: Request) => Promise<Response>
          }

          const chunks: Buffer[] = []
          for await (const c of req) chunks.push(c as Buffer)
          const body = Buffer.concat(chunks)

          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === 'string') headers.set(k, v)
            else if (Array.isArray(v)) headers.set(k, v.join(', '))
          }

          const method = req.method ?? 'GET'
          const request = new Request(`http://localhost${url}`, {
            method,
            headers,
            body: method === 'GET' || method === 'HEAD' ? undefined : body,
          })

          const response = await mod.handleLinkRequest(request)
          res.statusCode = response.status
          response.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (e) {
          res.statusCode = 500
          res.setHeader('content-type', 'application/json')
          res.end(
            JSON.stringify({
              ok: false,
              reasons: [{ code: 'dev-handler', message: `The dev endpoint failed to load: ${(e as Error).message}` }],
            }),
          )
        }
      }

      server.middlewares.use('/api/link', (req, res) => void handle(req, res, req.url ?? '/'))

      // The rewrite, spelled the way `vercel.json` spells it.
      server.middlewares.use('/g', (req, res, next) => {
        const id = (req.url ?? '/').replace(/^\//, '').split(/[?#]/)[0]
        if (id === '') return next()
        void handle(req, res, `/api/link?id=${encodeURIComponent(id)}`)
      })
    },
  }
}

// Otherwise no plugins: plain TS + three, no framework. The dev server is what the harness
// (tools/) drives, so keep it boring and deterministic — no HMR overlay in the captured
// frame (the canvas is read directly, but an overlay could steal focus).
export default defineConfig({
  plugins: [gardenerEndpoint(), shortLinkEndpoint()],
  server: { port: 5173, strictPort: true },
  /**
   * ── WHO WRITES THE VENDOR PREFIXES, AND WHY IT HAD TO BE THIS ONE ──────────
   *
   * Vite 8 minifies CSS with lightningcss, and lightningcss treats `backdrop-filter` and
   * `-webkit-backdrop-filter` as DUPLICATE declarations: it keeps whichever is written last
   * and deletes the other, at every target setting including `esnext`. The design system
   * wrote the standard property first and the prefixed one second — the conventional order —
   * so the STANDARD property was the one deleted, and every glass surface shipped carrying
   * only a declaration current Chromium does not implement. The bar, the panel, the menu
   * popover, the toast, the select list and the dialog scrim all reached production as flat
   * translucent fills, while every stylesheet in `src/ui/` said `blur(16px)` and every dev
   * server agreed with them. A dev server never minifies, so nothing local could show it.
   *
   * Naming targets is the fix, and it inverts the arrangement: `src/ui/**` now writes the
   * standard property ONLY, and lightningcss emits the prefix for the browsers below that
   * need one. Prefixes become build output, which is what they should always have been —
   * a hand-written prefix is a guess about a browser, frozen at the moment it was typed.
   *
   * The floor is Safari 15.4 because that is where `dialog` and `:has()` land, both of which
   * `src/ui/` uses; anything older cannot render this interface prefix or no prefix.
   */
  build: {
    target: 'esnext',
    // The JS target stays `esnext` — this is a WebGL2 world with no interest in older
    // engines. The CSS target is named SEPARATELY and lower, because it is not a question of
    // syntax support: it is the list lightningcss reads to decide which vendor prefixes to
    // WRITE, and `esnext` means "prefix nothing at all". One line, and it is the whole fix
    // described above.
    cssTarget: ['chrome111', 'safari15.4', 'firefox121'],
    // `api/` is a SERVER surface and must never be reachable from the client graph. Vite
    // only bundles what `index.html` imports, so this is already true — and
    // `tools/nokeys.mjs` greps the built artifact to prove it rather than assume it.
    rollupOptions: {},
  },
})
