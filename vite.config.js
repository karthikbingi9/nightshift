import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { mentorHandler } from './server/mentor.mjs'

export default defineConfig(({ mode, command, isPreview }) => {
  const env = loadEnv(mode, process.cwd(), 'GEMINI_')
  const enabled = !!(command === 'serve' && !isPreview && env.GEMINI_API_KEY && env.GEMINI_MODEL)
  return {
    plugins: [
      react(),
      {
        name: 'nightshift-dev-mentor',
        configureServer(server) {
          if (enabled)
            server.middlewares.use(
              '/api/mentor',
              mentorHandler({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL }),
            )
        },
      },
    ],
    define: { 'import.meta.env.VITE_MENTOR': JSON.stringify(enabled ? 'enabled' : 'offline') },
  }
})
