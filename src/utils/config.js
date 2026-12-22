let apiBases = []
let configuredApiBase = false
let initialDocumentTitle = ''

const stripTrailingSlash = (value) => String(value || '').trim().replace(/\/+$/, '')

const isSafeOrigin = (value) => {
  try {
    const u = new URL(value)
    return u.protocol === 'https:' || u.protocol === 'http:'
  } catch {
    return false
  }
}

export function initConfig() {
  configuredApiBase = false
  const origin = stripTrailingSlash(window.location.origin)
  apiBases = [origin]

  const metaContent = document.querySelector('meta[name="apiBase"]')?.getAttribute('content') || ''
  if (metaContent.trim()) {
    const parsed = metaContent
      .split(',')
      .map(stripTrailingSlash)
      .filter((item) => item && isSafeOrigin(item))
    if (parsed.length > 0) {
      apiBases = [...new Set(parsed)]
      configuredApiBase = true
    }
  }

  initialDocumentTitle = document.title || ''
  return apiBases
}

export function getApiBases() {
  if (apiBases.length > 0) return apiBases
  return [stripTrailingSlash(window.location.origin)]
}

export function getApiBaseByIndex(index = 0) {
  const bases = getApiBases()
  const idx = Number.isInteger(index) && index >= 0 && index < bases.length ? index : 0
  return bases[idx]
}

export function getWsBaseByIndex(index = 0) {
  const base = getApiBaseByIndex(index)
  try {
    const u = new URL(base)
    const proto = u.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${proto}//${u.host}`
  } catch {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${proto}//${window.location.host}`
  }
}

export function hasMultipleApiBases() {
  return getApiBases().length > 1
}

export function getInitialDocumentTitle() {
  return initialDocumentTitle
}

export function isSameOriginBase(baseUrl) {
  try {
    return new URL(baseUrl).origin === window.location.origin
  } catch {
    return true
  }
}

export function getAdminEntryUrl() {
  const primary = getApiBaseByIndex(0)
  if (!configuredApiBase || isSameOriginBase(primary)) {
    return '/admin#/admin'
  }
  return `${primary}/admin#/admin`
}

export function getSkinAssetUrl(assetPath) {
  const clean = String(assetPath || '').replace(/^\/+/, '')
  if (!clean) return ''
  const primary = getApiBaseByIndex(0)
  if (!configuredApiBase || isSameOriginBase(primary)) {
    return `/${clean}`
  }
  return `${primary}/${clean}`
}
