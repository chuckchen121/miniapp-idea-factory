import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  // GitHub Pages：由 scripts/build-pages.mjs 注入 VITE_BASE
  base: process.env.VITE_BASE || '/',
  plugins: [vue()],
})
