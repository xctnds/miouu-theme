import fs from 'node:fs'

const TURNSTILE_DOMAIN = 'https://challenges.cloudflare.com'
const INSIGHTS_DOMAIN = 'https://static.cloudflareinsights.com'
const FONTS_API_DOMAIN = 'https://fonts.googleapis.com'
const FONTS_STATIC_DOMAIN = 'https://fonts.gstatic.com'
const RAW_GITHUB_DOMAIN = 'https://raw.githubusercontent.com'
const FRANKFURTER_DOMAIN = 'https://api.frankfurter.dev'
const ER_API_DOMAIN = 'https://open.er-api.com'

const API_BASE_META_RE = /<meta\b(?=[^>]*\bname=["']apiBase["'])[^>]*>/i
const CSP_META_RE_GLOBAL = /<meta\b(?=[^>]*http-equiv=["']Content-Security-Policy["'])[^>]*>\s*/gi

function escapeHtmlAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function escapeCssUrl(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"')
}

export function stripCspMeta(html) {
  return html.replace(CSP_META_RE_GLOBAL, '')
}

function normalizeCspOrigin(value) {
  const raw = String(value || '').trim()
  if (!raw || /[\s;"']/.test(raw)) return ''
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return ''
    if (url.username || url.password || url.search || url.hash) return ''
    if (url.pathname && url.pathname !== '/') return ''
    return url.origin
  } catch {
    return ''
  }
}

export function parseCspOrigins(value) {
  return [
    ...new Set(
      String(value || '')
        .split(',')
        .map(normalizeCspOrigin)
        .filter(Boolean)
    )
  ]
}

function buildApiDomainsWithWs(rawApiDomains) {
  const domains = []
  for (const domain of [...new Set(rawApiDomains)]) {
    domains.push(domain)
    if (domain.startsWith('https://')) {
      domains.push(domain.replace('https://', 'wss://'))
    } else if (domain.startsWith('http://')) {
      domains.push(domain.replace('http://', 'ws://'))
    }
  }
  return [...new Set(domains)]
}

export function injectTitle(html, title) {
  const text = String(title || '').trim()
  if (!text) return html
  return html.replace(/<title>.*?<\/title>/is, `<title>${escapeHtmlAttr(text)}</title>`)
}

export function injectApiBase(html, apiBases) {
  const list = Array.isArray(apiBases) ? apiBases.filter(Boolean) : parseCspOrigins(apiBases)
  if (list.length === 0) return html
  const meta = `<meta name="apiBase" content="${escapeHtmlAttr(list.join(','))}">`
  if (API_BASE_META_RE.test(html)) {
    return html.replace(API_BASE_META_RE, meta)
  }
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `${meta}\n</head>`)
  }
  return `${meta}\n${html}`
}

export function buildBackgroundStyle(url, mobileUrl = '') {
  const desktop = String(url || '').trim()
  const mobile = String(mobileUrl || '').trim()
  if (!desktop && !mobile) return ''

  const rules = []
  let mobileBg = ''
  if (desktop) {
    const safe = escapeCssUrl(desktop)
    rules.push(
      `body{background-image:url('${safe}') !important;background-size:cover !important;background-attachment:fixed !important;background-position:center !important;background-repeat:no-repeat !important;}`
    )
    mobileBg = safe
  }
  if (mobile) {
    mobileBg = escapeCssUrl(mobile)
  }
  if (mobileBg) {
    rules.push(
      `@media (max-width:767px){body{position:relative;min-height:100vh;background-image:none !important;background-attachment:scroll !important;}body::after{content:"";position:fixed;inset:0;width:100%;height:100lvh;pointer-events:none;z-index:-1;background-image:url('${mobileBg}') !important;background-size:cover !important;background-position:center !important;background-repeat:no-repeat !important;}}`
    )
  }
  return `<style id="env-bg-style">${rules.join('')}</style>`
}

export function buildCspMeta({ apiDomains = [], staticDomains = [] } = {}) {
  const uniq = (list) => [...new Set(list.filter(Boolean))].join(' ')
  const connectSrc = uniq([
    "'self'",
    TURNSTILE_DOMAIN,
    INSIGHTS_DOMAIN,
    RAW_GITHUB_DOMAIN,
    FRANKFURTER_DOMAIN,
    ER_API_DOMAIN,
    ...buildApiDomainsWithWs(apiDomains)
  ])
  const imgSrc = uniq(["'self'", TURNSTILE_DOMAIN, RAW_GITHUB_DOMAIN, ...apiDomains, ...staticDomains, 'data:'])
  const scriptSrc = uniq(["'self'", "'unsafe-inline'", TURNSTILE_DOMAIN, INSIGHTS_DOMAIN, ...staticDomains])
  const styleSrc = uniq(["'self'", "'unsafe-inline'", TURNSTILE_DOMAIN, FONTS_API_DOMAIN, ...staticDomains])
  const fontSrc = uniq(["'self'", TURNSTILE_DOMAIN, FONTS_STATIC_DOMAIN, ...staticDomains])
  const policy = [
    `default-src 'self'`,
    `script-src ${scriptSrc}`,
    `style-src ${styleSrc}`,
    `img-src ${imgSrc}`,
    `media-src ${imgSrc}`,
    `font-src ${fontSrc}`,
    `connect-src ${connectSrc}`,
    `frame-src ${TURNSTILE_DOMAIN}`,
    `form-action 'self'`,
    `object-src 'none'`,
    `base-uri 'self'`
  ].join('; ')
  return `<meta http-equiv="Content-Security-Policy" content="${escapeHtmlAttr(policy)}">`
}

export function loadEnvFile(envPath) {
  const env = {}
  if (!fs.existsSync(envPath)) return env
  const content = fs.readFileSync(envPath, 'utf8')
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eqIndex = trimmed.indexOf('=')
    if (eqIndex === -1) continue
    const key = trimmed.slice(0, eqIndex).trim()
    if (!key) continue
    let value = trimmed.slice(eqIndex + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    env[key] = value
  }
  return env
}

export function applyEnvFile(envPath) {
  const env = loadEnvFile(envPath)
  for (const [key, value] of Object.entries(env)) {
    if (!(key in process.env) || process.env[key] === '') {
      process.env[key] = value
    }
  }
}
