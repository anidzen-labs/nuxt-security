import { describe, expect, it } from 'vitest'
import { addNonceAround, isAppMarkup, addNonce, buildCsp, mergeRules, resolveSecurity, SecurityConfigError, sources, staticRules } from '../../src/runtime/shared/policy'

describe('resolveSecurity', () => {
  it('turns every protection on by default', () => {
    const security = resolveSecurity()

    expect(security.frameAncestors).toBe('\'none\'')
    expect(security.referrerPolicy).toBe('same-origin')
    expect(security.csp).not.toBe(false)
    expect(security.noStore).toBe(false)
  })

  it('refuses script sources that would undo the nonce', () => {
    expect(() => resolveSecurity({ csp: { scriptSrc: ['\'unsafe-inline\''] } })).toThrow(SecurityConfigError)
    expect(() => resolveSecurity({ csp: { scriptSrc: 'https:' } })).toThrow(/scriptSrc/)
  })

  it('refuses an empty frame-ancestors value', () => {
    expect(() => resolveSecurity({ frameAncestors: ' ' })).toThrow(/frameAncestors/)
  })
})

describe('staticRules', () => {
  it('denies framing and sniffing on every route', () => {
    const headers = staticRules(resolveSecurity())['/**']!.headers

    expect(headers['x-frame-options']).toBe('DENY')
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['content-security-policy']).toBe('frame-ancestors \'none\'')
    expect(headers['cache-control']).toBeUndefined()
  })

  it('leaves X-Frame-Options out for an origin list it cannot express', () => {
    const headers = staticRules(resolveSecurity({ frameAncestors: '\'self\' https://site.example' }))['/**']!.headers

    expect(headers['x-frame-options']).toBeUndefined()
    expect(headers['content-security-policy']).toBe('frame-ancestors \'self\' https://site.example')
  })

  it('keeps hashed assets cacheable when pages are no-store', () => {
    const rules = staticRules(resolveSecurity({ noStore: true }))

    expect(rules['/**']!.headers['cache-control']).toBe('no-store')
    expect(rules['/_nuxt/**']!.headers['cache-control']).toContain('immutable')
  })

  it('lets a header the app set in its own route rules win', () => {
    const merged = mergeRules({ '/**': { headers: { 'referrer-policy': 'no-referrer' } } }, staticRules(resolveSecurity()))

    expect((merged['/**']!.headers as Record<string, string>)['referrer-policy']).toBe('no-referrer')
  })
})

describe('buildCsp', () => {
  it('lets only scripts carrying the nonce run', () => {
    const security = resolveSecurity()
    const policy = buildCsp(security.csp as Exclude<typeof security.csp, false>, 'abc', security.frameAncestors)

    expect(policy).toContain('script-src \'self\' \'nonce-abc\' \'strict-dynamic\'')
    expect(policy).toContain('object-src \'none\'')
    expect(policy).toContain('base-uri \'self\'')
    expect(policy).toContain('frame-ancestors \'none\'')
    expect(policy).not.toContain('unsafe-eval')
  })

  it('adds the origins the app talks to, once, from a list or a string', () => {
    const security = resolveSecurity({ csp: { connectSrc: 'wss://rt.example, wss://rt.example', frameSrc: ['https://a.example'], mediaSrc: 'https://media.example' } })
    const policy = buildCsp(security.csp as Exclude<typeof security.csp, false>, 'n', false)

    expect(policy).toContain('connect-src \'self\' wss://rt.example;')
    expect(policy).toContain('frame-src \'self\' https://a.example')
    expect(policy).toContain('media-src \'self\' blob: https://media.example')
    expect(policy).not.toContain('frame-ancestors')
  })
})

describe('addNonce', () => {
  it('marks every script and module preload once', () => {
    const html = '<script type="module" src="/_nuxt/e.js"></script><link rel="modulepreload" href="/_nuxt/a.js"><link rel="stylesheet" href="/a.css"><script nonce="x">1</script>'

    const marked = addNonce(html, 'n1')

    expect(marked).toContain('<script nonce="n1" type="module"')
    expect(marked).toContain('<link nonce="n1" rel="modulepreload"')
    expect(marked).toContain('<link rel="stylesheet"')
    expect(marked.match(/nonce="n1"/g)).toHaveLength(2)
  })
})

describe('where a nonce goes', () => {
  it('marks real script tags and module preloads only', () => {
    const html = '<link rel="modulepreload" href="a.js"><link rel="preload" href="a.css"><script src="a.js"></script><script nonce="kept"></script>'

    expect(addNonce(html, 'n')).toBe('<link nonce="n" rel="modulepreload" href="a.js"><link rel="preload" href="a.css"><script nonce="n" src="a.js"></script><script nonce="kept"></script>')
  })

  it.each([
    '<meta content="<script>alert(1)</script>">',
    '<img alt=\'x"<script>\' src="a.png">',
    '<!-- <script>alert(1)</script> -->',
    '<textarea><script>alert(1)</script></textarea>',
    '<title><script></title>',
    'a < script and a <broken',
  ])('leaves %s alone', (html) => {
    expect(addNonce(html, 'n')).toBe(html)
  })

  it('skips what a script holds as text', () => {
    expect(addNonce('<script>const tag = "<script>"</script>', 'n')).toBe('<script nonce="n">const tag = "<script>"</script>')
  })

  it('leaves the markup of the app as it is', () => {
    const app = '<div id="__nuxt"><script>fromContent()</script></div>'

    expect(addNonceAround(`<script></script>${app}<script></script>`, 'n', [app])).toBe(`<script nonce="n"></script>${app}<script nonce="n"></script>`)
  })

  it('tells a script of a module from the markup of the app', () => {
    expect(isAppMarkup(' <script>x</script>')).toBe(false)
    expect(isAppMarkup('<div id="__nuxt"></div>')).toBe(true)
  })
})

describe('a source that carries a directive of its own', () => {
  it('is dropped', () => {
    expect(sources('https://a.example; script-src *')).not.toContain('https://a.example;')
  })
})
