#!/usr/bin/env node
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  applyEnvFile,
  buildBackgroundStyle,
  buildCspMeta,
  injectApiBase,
  injectTitle,
  parseCspOrigins,
  stripCspMeta
} from './csp-utils.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const distDir = path.join(rootDir, 'dist')

applyEnvFile(path.join(rootDir, '.env'))

const apiBaseOrigins = parseCspOrigins(process.env.API_BASE || '')
const cspApiOrigins = parseCspOrigins(process.env.CSP_API || '')
const cspStaticOrigins = parseCspOrigins(process.env.CSP_STATIC || '')
const title = String(process.env.TITLE || '').trim()
const backgroundImage = String(process.env.BACKGROUND_IMAGE || '').trim()
const mobileBackgroundImage = String(process.env.BACKGROUND_IMAGE_MOBILE || '').trim()

console.log('[build:github-page] Config summary:', {
  apiBaseCount: apiBaseOrigins.length,
  hasTitle: Boolean(title),
  hasBackgroundImage: Boolean(backgroundImage),
  hasMobileBackgroundImage: Boolean(mobileBackgroundImage),
  hasCspOverrides: cspApiOrigins.length > 0 || cspStaticOrigins.length > 0
})

if (fs.existsSync(distDir)) {
  fs.rmSync(distDir, { recursive: true, force: true })
}

execSync('npx vite build', {
  cwd: rootDir,
  stdio: 'inherit',
  env: { ...process.env, VITE_BASE: './' }
})

const indexHtmlPath = path.join(distDir, 'index.html')
if (!fs.existsSync(indexHtmlPath)) {
  throw new Error('Expected dist/index.html after vite build')
}

let html = fs.readFileSync(indexHtmlPath, 'utf8')
html = stripCspMeta(html)
html = injectTitle(html, title)
html = injectApiBase(html, apiBaseOrigins)

if (cspApiOrigins.length > 0 || cspStaticOrigins.length > 0) {
  const cspMeta = buildCspMeta({
    apiDomains: [...new Set([...apiBaseOrigins, ...cspApiOrigins])],
    staticDomains: cspStaticOrigins
  })
  html = html.replace(/<\/head>/i, `${cspMeta}\n</head>`)
}

if (backgroundImage || mobileBackgroundImage) {
  const bgStyle = buildBackgroundStyle(backgroundImage, mobileBackgroundImage)
  html = html.replace(/<\/head>/i, `${bgStyle}\n</head>`)
}

fs.writeFileSync(indexHtmlPath, html, 'utf8')

const entries = fs.readdirSync(distDir).sort()
const unexpected = entries.filter((name) => name !== 'index.html' && name !== 'assets')
if (unexpected.length > 0) {
  throw new Error(`Unexpected files in dist/: ${unexpected.join(', ')}`)
}

console.log('[build:github-page] Done. Output entries:', entries)
