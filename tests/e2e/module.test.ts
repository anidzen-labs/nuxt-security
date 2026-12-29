import { fileURLToPath } from 'node:url'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'

process.env.NUXT_SECURITY_CSP_CONNECT_SRC = 'wss://runtime.example'

await setup({
  rootDir: fileURLToPath(new URL('./fixtures/basic', import.meta.url)),
  server: true,
  browser: false,
})

function nonceOf(policy: string) {
  return /'nonce-([^']+)'/.exec(policy)?.[1]
}

describe('module in a built Nuxt app', () => {
  it('sends a policy whose nonce is on every script of the page', async () => {
    const response = await fetch('/')
    const policy = response.headers.get('content-security-policy') ?? ''
    const html = await response.text()
    const nonce = nonceOf(policy)

    expect(nonce).toBeTruthy()
    const scripts = (html.match(/<script\b[^>]*>(?!window\.(?:stolen|fromMeta))/g) ?? []).filter(tag => tag !== '<script>')
    expect(scripts.length).toBeGreaterThan(0)
    for (const tag of scripts) expect(tag).toContain(`nonce="${nonce}"`)
    expect(html).toContain(`<script nonce="${nonce}">window.lateBody`)
  })

  it('never marks a script that came with the content of the page', async () => {
    const html = await (await fetch('/')).text()

    expect(html).toContain('<script>window.stolen = true</script>')
    expect(html).not.toMatch(/nonce="[^"]+">window\.(?:stolen|fromMeta)/)
  })

  it('marks a script another plugin adds after the page is rendered', async () => {
    const response = await fetch('/')
    const nonce = nonceOf(response.headers.get('content-security-policy') ?? '')

    expect(await response.text()).toContain(`<script nonce="${nonce}">window.lateConfig`)
  })

  it('draws a fresh nonce for every response', async () => {
    const first = nonceOf((await fetch('/')).headers.get('content-security-policy') ?? '')
    const second = nonceOf((await fetch('/')).headers.get('content-security-policy') ?? '')

    expect(first).not.toBe(second)
  })

  it('takes connect sources from the environment at runtime', async () => {
    const policy = (await fetch('/')).headers.get('content-security-policy') ?? ''

    expect(policy).toContain('connect-src \'self\' wss://runtime.example')
    expect(policy).toContain('frame-ancestors \'self\' https://site.example')
  })

  it('adds the sources a security:csp hook pushes', async () => {
    const policy = (await fetch('/')).headers.get('content-security-policy') ?? ''

    expect(policy).toContain('frame-src \'self\' https://embed.example')
  })

  it('lets one response be framed by the parent a middleware names', async () => {
    const policy = (await fetch('/?embed=1')).headers.get('content-security-policy') ?? ''

    expect(policy).toContain('frame-ancestors https://parent.example')
    expect(policy).not.toContain('site.example')
  })

  it('sends the static headers on every route', async () => {
    const response = await fetch('/')

    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('referrer-policy')).toBe('same-origin')
    expect(response.headers.get('x-frame-options')).toBeNull()
    expect(await $fetch('/')).toContain('secured')
  })
})
