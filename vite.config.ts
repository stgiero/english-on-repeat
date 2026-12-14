import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { offlineBuild } from './offline-build.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), offlineBuild()],
})
