import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  base: '/Farm-2-0/',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})