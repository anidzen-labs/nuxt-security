export interface SecurityCspOptions {
  connectSrc?: string[] | string
  imgSrc?: string[] | string
  mediaSrc?: string[] | string
  fontSrc?: string[] | string
  frameSrc?: string[] | string
  scriptSrc?: string[] | string
  styleSrc?: string[] | string
  reportOnly?: boolean
  reportUri?: string
}

export interface SecurityModuleOptions {
  frameAncestors?: string | false
  referrerPolicy?: string
  permissionsPolicy?: string | false
  crossOriginOpenerPolicy?: string | false
  noStore?: boolean
  csp?: boolean | SecurityCspOptions
}

export interface ResolvedCsp {
  connectSrc: string[]
  imgSrc: string[]
  mediaSrc: string[]
  fontSrc: string[]
  frameSrc: string[]
  scriptSrc: string[]
  styleSrc: string[]
  reportOnly: boolean
  reportUri: string
}

export interface ResolvedSecurity {
  frameAncestors: string | false
  referrerPolicy: string
  permissionsPolicy: string | false
  crossOriginOpenerPolicy: string | false
  noStore: boolean
  csp: ResolvedCsp | false
}

export type SecurityRouteRules = Record<string, { headers: Record<string, string> }>

export class SecurityConfigError extends Error {
  constructor(readonly issues: string[]) {
    super(`[@anidzen/nuxt-security] Invalid configuration:\n${issues.map(issue => `  - ${issue}`).join('\n')}`)
    this.name = 'SecurityConfigError'
  }
}

const UNSAFE_SCRIPT_SOURCES = new Set(['\'unsafe-inline\'', '\'unsafe-eval\'', '*', 'http:', 'https:', 'data:'])

export function sources(value: string[] | string | undefined): string[] {
  const values = Array.isArray(value) ? value : [value]
  return [...new Set(values.flatMap(item => String(item ?? '').split(/[\s,]+/)).filter(source => source && !source.includes(';')))]
}

export function resolveSecurity(options: SecurityModuleOptions = {}): ResolvedSecurity {
  const issues: string[] = []
  const csp = options.csp === false ? false : resolveCsp(options.csp === true || options.csp === undefined ? {} : options.csp, issues)

  const frameAncestors = options.frameAncestors === undefined ? '\'none\'' : options.frameAncestors
  if (typeof frameAncestors === 'string' && !frameAncestors.trim()) {
    issues.push('`frameAncestors` cannot be empty: use `false` to leave framing to the app, or `\'none\'` to forbid it.')
  }

  if (issues.length) throw new SecurityConfigError(issues)

  return {
    frameAncestors,
    referrerPolicy: options.referrerPolicy ?? 'same-origin',
    permissionsPolicy: options.permissionsPolicy === undefined
      ? 'camera=(), microphone=(), geolocation=(), payment=()'
      : options.permissionsPolicy,
    crossOriginOpenerPolicy: options.crossOriginOpenerPolicy === undefined ? 'same-origin' : options.crossOriginOpenerPolicy,
    noStore: options.noStore ?? false,
    csp,
  }
}

function resolveCsp(options: SecurityCspOptions, issues: string[]): ResolvedCsp {
  const scriptSrc = sources(options.scriptSrc)
  for (const source of scriptSrc) {
    if (UNSAFE_SCRIPT_SOURCES.has(source)) issues.push(`\`csp.scriptSrc\` cannot contain ${source}: it would let any script run past the nonce.`)
  }
  return {
    connectSrc: sources(options.connectSrc),
    imgSrc: sources(options.imgSrc),
    mediaSrc: sources(options.mediaSrc),
    fontSrc: sources(options.fontSrc),
    frameSrc: sources(options.frameSrc),
    scriptSrc,
    styleSrc: sources(options.styleSrc),
    reportOnly: options.reportOnly ?? false,
    reportUri: options.reportUri ?? '',
  }
}

export function staticRules(security: ResolvedSecurity): SecurityRouteRules {
  const headers: Record<string, string> = {
    'x-content-type-options': 'nosniff',
    'referrer-policy': security.referrerPolicy,
  }
  if (security.permissionsPolicy) headers['permissions-policy'] = security.permissionsPolicy
  if (security.crossOriginOpenerPolicy) headers['cross-origin-opener-policy'] = security.crossOriginOpenerPolicy

  if (security.frameAncestors) {
    headers['content-security-policy'] = `frame-ancestors ${security.frameAncestors}`
    if (security.frameAncestors === '\'none\'') headers['x-frame-options'] = 'DENY'
    else if (security.frameAncestors === '\'self\'') headers['x-frame-options'] = 'SAMEORIGIN'
  }

  const rules: SecurityRouteRules = { '/**': { headers } }
  if (security.noStore) {
    headers['cache-control'] = 'no-store'
    rules['/_nuxt/**'] = { headers: { 'cache-control': 'public, max-age=31536000, immutable' } }
  }
  return rules
}

export function mergeRules(existing: Record<string, Record<string, unknown>>, rules: SecurityRouteRules) {
  for (const [path, rule] of Object.entries(rules)) {
    const current = (existing[path] ??= {})
    const headers = (current.headers ??= {}) as Record<string, string>
    for (const [name, value] of Object.entries(rule.headers)) headers[name] ??= value
  }
  return existing
}

function join(values: (string | string[])[]): string {
  return sources(values.flat()).join(' ')
}

export function buildCsp(csp: ResolvedCsp, nonce: string, frameAncestors: string | false): string {
  const directives: [string, string][] = [
    ['default-src', '\'self\''],
    ['script-src', join(['\'self\'', `'nonce-${nonce}'`, '\'strict-dynamic\'', csp.scriptSrc])],
    ['style-src', join(['\'self\'', '\'unsafe-inline\'', csp.styleSrc])],
    ['img-src', join(['\'self\'', 'data:', 'blob:', csp.imgSrc])],
    ['media-src', join(['\'self\'', 'blob:', csp.mediaSrc])],
    ['font-src', join(['\'self\'', 'data:', csp.fontSrc])],
    ['connect-src', join(['\'self\'', csp.connectSrc])],
    ['frame-src', join(['\'self\'', csp.frameSrc])],
    ['worker-src', '\'self\' blob:'],
    ['object-src', '\'none\''],
    ['base-uri', '\'self\''],
    ['form-action', '\'self\''],
  ]
  if (frameAncestors) directives.push(['frame-ancestors', frameAncestors])
  if (csp.reportUri) directives.push(['report-uri', csp.reportUri])
  return directives.map(([name, value]) => `${name} ${value}`).join('; ')
}

const RAW_TEXT = new Set(['script', 'style', 'textarea', 'title', 'xmp', 'noembed', 'noframes', 'iframe'])
const TAG_NAME = /[a-z][^\s/>]*/iy
const ATTRIBUTE = /[\s/]*(?:([^\s/>][^\s/>=]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?)?/y

interface Tag {
  name: string
  attributes: Map<string, string>
  end: number
}

function readTag(html: string, start: number): Tag | undefined {
  TAG_NAME.lastIndex = start + 1
  const name = TAG_NAME.exec(html)?.[0]
  if (!name) return undefined

  const attributes = new Map<string, string>()
  let at = start + 1 + name.length
  for (;;) {
    ATTRIBUTE.lastIndex = at
    const [matched = '', attribute, double, single, bare] = ATTRIBUTE.exec(html) ?? []
    at += matched.length
    if (!attribute) break
    attributes.set(attribute.toLowerCase(), double ?? single ?? bare ?? '')
  }
  return html[at] === '>' ? { name: name.toLowerCase(), attributes, end: at + 1 } : undefined
}

function takesNonce({ name, attributes }: Tag): boolean {
  if (attributes.has('nonce')) return false
  return name === 'script' || (name === 'link' && attributes.get('rel')?.toLowerCase() === 'modulepreload')
}

export function addNonce(html: string, nonce: string): string {
  const closing = /<\/([a-z]+)(?=[\s/>])/gi
  let marked = ''
  let copied = 0
  let at = 0

  while ((at = html.indexOf('<', at)) !== -1) {
    if (html.startsWith('<!--', at)) {
      const end = html.indexOf('-->', at + 4)
      at = end === -1 ? html.length : end + 3
      continue
    }

    const tag = readTag(html, at)
    if (!tag) {
      at += 1
      continue
    }

    if (takesNonce(tag)) {
      const after = at + 1 + tag.name.length
      marked += `${html.slice(copied, after)} nonce="${nonce}"`
      copied = after
    }

    at = tag.end
    if (!RAW_TEXT.has(tag.name)) continue

    closing.lastIndex = at
    let match = closing.exec(html)
    while (match && match[1]!.toLowerCase() !== tag.name) match = closing.exec(html)
    at = match ? match.index : html.length
  }

  return marked + html.slice(copied)
}

export function addNonceAround(html: string, nonce: string, untrusted: readonly string[]): string {
  let marked = ''
  let from = 0
  for (const chunk of untrusted) {
    const at = chunk ? html.indexOf(chunk, from) : -1
    if (at === -1) continue
    marked += addNonce(html.slice(from, at), nonce) + chunk
    from = at + chunk.length
  }
  return marked + addNonce(html.slice(from), nonce)
}

export function isAppMarkup(chunk: string): boolean {
  return !/^\s*<script\b/i.test(chunk)
}
