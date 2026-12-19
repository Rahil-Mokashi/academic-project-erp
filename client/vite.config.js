import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react()],
  server: {
    // Allow serving files from /shared (a sibling of /client), which holds
    // the Zod validation schemas shared with the server.
    fs: {
      allow: [path.resolve(__dirname, '..')],
    },
  },
})

