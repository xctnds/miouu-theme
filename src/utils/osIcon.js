import { getSkinAssetUrl } from './config.js'

const OS_CONFIGS = [
  { name: 'AlmaLinux', image: 'os-alma.svg', keywords: ['alma', 'almalinux'] },
  { name: 'Alpine Linux', image: 'os-alpine.webp', keywords: ['alpine', 'alpine linux'] },
  { name: 'CentOS', image: 'os-centos.svg', keywords: ['centos', 'cent os'] },
  { name: 'Debian', image: 'os-debian.svg', keywords: ['debian', 'debian gnu/linux', 'deb'] },
  { name: 'Ubuntu', image: 'os-ubuntu.svg', keywords: ['ubuntu', 'elementary'] },
  { name: 'macOS', image: 'os-macos.svg', keywords: ['macos', 'mac os', 'darwin', 'os x'] },
  { name: 'Windows', image: 'os-windows.svg', keywords: ['windows', 'win32', 'win64', 'win10', 'win11', 'win server', 'microsoft'] },
  { name: 'Arch Linux', image: 'os-arch.svg', keywords: ['arch', 'archlinux', 'arch linux'] },
  { name: 'Kali Linux', image: 'os-kail.svg', keywords: ['kail', 'kali', 'kali linux'] },
  { name: 'iStoreOS', image: 'os-istore.png', keywords: ['istore', 'istoreos', 'istore os'] },
  { name: 'OpenWrt', image: 'os-openwrt.svg', keywords: ['openwrt', 'open wrt', 'open-wrt', 'qwrt', 'kwrt'] },
  { name: 'ImmortalWrt', image: 'os-openwrt.svg', keywords: ['immortalwrt', 'immortal', 'emmortal'] },
  { name: 'NixOS', image: 'os-nix.svg', keywords: ['nixos', 'nix os', 'nix'] },
  { name: 'Rocky Linux', image: 'os-rocky.svg', keywords: ['rocky', 'rocky linux'] },
  { name: 'Fedora', image: 'os-fedora.svg', keywords: ['fedora'] },
  { name: 'openSUSE', image: 'os-openSUSE.svg', keywords: ['opensuse', 'open suse', 'suse'] },
  { name: 'Gentoo', image: 'os-gentoo.svg', keywords: ['gentoo'] },
  { name: 'Red Hat', image: 'os-redhat.svg', keywords: ['redhat', 'rhel', 'red hat'] },
  { name: 'Linux Mint', image: 'os-mint.svg', keywords: ['mint', 'linux mint'] },
  { name: 'Manjaro', image: 'os-manjaro-.svg', keywords: ['manjaro'] },
  { name: 'Armbian', image: 'os-armbian.png', keywords: ['armbox', 'armbian'] },
  { name: 'Synology DSM', image: 'os-synology.ico', keywords: ['synology', 'dsm', 'synology dsm'] },
  { name: 'Proxmox VE', image: 'os-proxmox.ico', keywords: ['proxmox', 'proxmox ve', 'pve'] },
  { name: 'Alibaba Cloud Linux', image: 'os-alibaba.svg', keywords: ['alibaba', 'aliyun', 'alinux', 'anolis', 'openanolis', '阿里', '龙蜥'] },
  { name: 'OpenCloudOS', image: 'os-opencloud.svg', keywords: ['opencloud', 'opencloudos', 'opencloud os'] },
  { name: 'Oracle Linux', image: 'os-oracle.svg', keywords: ['oracle', 'oracle linux'] }
]

const DEFAULT_OS = { name: 'Unknown', image: 'os-unknown.svg' }

function findOsConfig(osString) {
  const input = String(osString || '').toLowerCase().trim()
  if (!input) return DEFAULT_OS
  for (const cfg of OS_CONFIGS) {
    if (cfg.keywords.some((kw) => input.includes(kw))) return cfg
  }
  return DEFAULT_OS
}

export function getOsIconUrl(osString) {
  const image = findOsConfig(osString).image
  return getSkinAssetUrl(`os-icons/${image}`)
}

export function getOsDisplayName(osString) {
  const cfg = findOsConfig(osString)
  if (cfg !== DEFAULT_OS) return cfg.name
  const raw = String(osString || '').trim()
  if (!raw) return DEFAULT_OS.name
  return raw.split(/[\s/]/)[0] || DEFAULT_OS.name
}

const REGION_NAMES = {
  CN: ['中国', 'China'],
  HK: ['中国香港', 'Hong Kong'],
  TW: ['中国台湾', 'Taiwan'],
  MO: ['中国澳门', 'Macao'],
  JP: ['日本', 'Japan'],
  KR: ['韩国', 'South Korea'],
  SG: ['新加坡', 'Singapore'],
  US: ['美国', 'United States'],
  CA: ['加拿大', 'Canada'],
  GB: ['英国', 'United Kingdom'],
  UK: ['英国', 'United Kingdom'],
  DE: ['德国', 'Germany'],
  FR: ['法国', 'France'],
  NL: ['荷兰', 'Netherlands'],
  FI: ['芬兰', 'Finland'],
  SE: ['瑞典', 'Sweden'],
  NO: ['挪威', 'Norway'],
  DK: ['丹麦', 'Denmark'],
  CH: ['瑞士', 'Switzerland'],
  AT: ['奥地利', 'Austria'],
  BE: ['比利时', 'Belgium'],
  LU: ['卢森堡', 'Luxembourg'],
  IE: ['爱尔兰', 'Ireland'],
  ES: ['西班牙', 'Spain'],
  PT: ['葡萄牙', 'Portugal'],
  IT: ['意大利', 'Italy'],
  PL: ['波兰', 'Poland'],
  CZ: ['捷克', 'Czechia'],
  RU: ['俄罗斯', 'Russia'],
  UA: ['乌克兰', 'Ukraine'],
  TR: ['土耳其', 'Turkey'],
  AE: ['阿联酋', 'UAE'],
  AU: ['澳大利亚', 'Australia'],
  NZ: ['新西兰', 'New Zealand'],
  IN: ['印度', 'India'],
  MY: ['马来西亚', 'Malaysia'],
  TH: ['泰国', 'Thailand'],
  VN: ['越南', 'Vietnam'],
  PH: ['菲律宾', 'Philippines'],
  ID: ['印度尼西亚', 'Indonesia'],
  BR: ['巴西', 'Brazil'],
  AR: ['阿根廷', 'Argentina'],
  ZA: ['南非', 'South Africa']
}

export function getRegionDisplayName(region, lang = 'zh') {
  const code = String(region || '').trim().toUpperCase()
  if (!code) return ''
  const entry = REGION_NAMES[code]
  if (entry) return lang === 'zh' ? entry[0] : entry[1]
  return code
}

function getFlagRegionCode(region) {
  const code = String(region || '').trim().toUpperCase()
  if (!code) return ''
  if (code === 'TW') return 'cn'
  if (code === 'UK') return 'gb'
  return code.toLowerCase()
}

export function getFlagUrl(region) {
  const code = getFlagRegionCode(region)
  if (!code) return ''
  return getSkinAssetUrl(`flags/${code}.svg`)
}
