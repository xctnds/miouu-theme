import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  buildBackgroundStyle,
  injectApiBase,
  injectTitle,
  loadEnvFile,
  parseCspOrigins,
  stripCspMeta
} from './scripts/csp-utils.js'
import { createDevMockPlugin } from './scripts/dev-mock-plugin.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function envInjectPlugin(localEnv) {
  const apiBase = parseCspOrigins(process.env.API_BASE || localEnv.API_BASE || '')
  const title = process.env.TITLE || localEnv.TITLE || ''
  const bg = process.env.BACKGROUND_IMAGE || localEnv.BACKGROUND_IMAGE || ''
  const bgMobile = process.env.BACKGROUND_IMAGE_MOBILE || localEnv.BACKGROUND_IMAGE_MOBILE || ''

  return {
    name: 'miouu-env-inject',
    transformIndexHtml(html) {
      let next = stripCspMeta(html)
      next = injectTitle(next, title)
      next = injectApiBase(next, apiBase)
      if (bg || bgMobile) {
        next = next.replace(/<\/head>/i, `${buildBackgroundStyle(bg, bgMobile)}\n</head>`)
      }
      return next
    }
  }
}

export default defineConfig(({ command }) => {
  const localEnv = loadEnvFile(path.resolve(__dirname, '.env'))
  const useMock = command === 'serve' && process.env.VITE_MOCK === '1'
  const proxyTarget = process.env.VITE_DEV_PROXY_TARGET || localEnv.VITE_DEV_PROXY_TARGET || 'http://127.0.0.1:8787'

  const plugins = [vue(), envInjectPlugin(localEnv)]
  if (useMock) {
    plugins.push(createDevMockPlugin())
  }

  return {
    plugins,
    base: process.env.VITE_BASE || './',
    publicDir: false,
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src')
      }
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      emptyOutDir: true,
      rollupOptions: {
        output: {
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]'
        }
      }
    },
    server: {
      port: 5173,
      strictPort: false,
      proxy: useMock
        ? undefined
        : {
            '/api': { target: proxyTarget, changeOrigin: true, ws: true },
            '/flags': { target: proxyTarget, changeOrigin: true },
            '/os-icons': { target: proxyTarget, changeOrigin: true },
            '/admin': { target: proxyTarget, changeOrigin: true }
          }
    }
  }
})
