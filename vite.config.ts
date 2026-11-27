import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Serves api/suggest during `npm run dev`, so local development works the
 * same as on Vercel. The key is read from .env on the server side only.
 */
function devApi(env: Record<string, string>): Plugin {
  return {
    name: 'planchette-dev-api',
    configureServer(server) {
      server.middlewares.use('/api/suggest', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end()
          return
        }
        let body = ''
        req.on('data', (chunk: Buffer) => {
          body += chunk.toString()
        })
        req.on('end', () => {
          void (async () => {
            const mod = (await server.ssrLoadModule('/api/suggest.ts')) as typeof import('./api/suggest.ts')
            let raw: unknown = null
            try {
              raw = JSON.parse(body)
            } catch {
              raw = null
            }
            const result = await mod.handleSuggest(raw, { GEMINI_API_KEY: env.GEMINI_API_KEY, GEMINI_MODEL: env.GEMINI_MODEL })
            res.statusCode = result.status
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify(result.body))
          })()
        })
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  // Empty prefix: load GEMINI_* too, but only into this server process, never the bundle.
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss(), devApi(env)],
    resolve: {
      alias: {
        '@': `${import.meta.dirname}/src`,
      },
    },
  }
})
