import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  base: '/my_farm-2/',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})
