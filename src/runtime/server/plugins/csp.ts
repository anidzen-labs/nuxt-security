import { randomBytes } from 'node:crypto'
import { setResponseHeader, type H3Event } from 'h3'
import { defineNitroPlugin, useRuntimeConfig } from 'nitropack/runtime'
import { addNonce, addNonceAround, buildCsp, isAppMarkup, sources, type ResolvedCsp } from '../../shared/policy'

interface RenderedResponse {
  body?: unknown
  headers?: Record<string, string>
}

interface RenderedHtml {
  body: string[]
}

interface RenderHooks {
  hook: {
    (name: 'request', handler: () => void): () => void
    (name: 'render:html', handler: (html: RenderedHtml, context: { event: H3Event }) => void): void
    (name: 'render:response', handler: (response: RenderedResponse, context: { event: H3Event }) => Promise<void>): void
  }
  callHook: (name: 'security:csp', csp: ResolvedCsp, context: { event: H3Event }) => Promise<unknown>
}

interface RuntimeSecurity {
  frameAncestors: string | false
  csp: ResolvedCsp | false
}

function fromEnvironment(csp: ResolvedCsp): ResolvedCsp {
  return {
    ...csp,
    connectSrc: sources(csp.connectSrc),
    imgSrc: sources(csp.imgSrc),
    mediaSrc: sources(csp.mediaSrc),
    fontSrc: sources(csp.fontSrc),
    frameSrc: sources(csp.frameSrc),
    scriptSrc: sources(csp.scriptSrc),
    styleSrc: sources(csp.styleSrc),
  }
}

export default defineNitroPlugin((nitroApp) => {
  const hooks = nitroApp.hooks as unknown as RenderHooks

  const stopWaiting = hooks.hook('request', () => {
    stopWaiting()
    hooks.hook('render:html', (html, { event }) => {
      event.context.cspAppMarkup = html.body.filter(isAppMarkup)
    })
  })

  hooks.hook('render:response', async (response, { event }) => {
    const security = useRuntimeConfig(event).security as RuntimeSecurity | undefined
    if (!security?.csp || typeof response.body !== 'string') return
    if (!response.body.trimStart().toLowerCase().startsWith('<!doctype html')) return

    const nonce = randomBytes(16).toString('base64')
    event.context.cspNonce = nonce
    const appMarkup = event.context.cspAppMarkup as string[] | undefined
    const body = response.body
    if (appMarkup?.every(chunk => body.includes(chunk))) {
      response.body = addNonceAround(body, nonce, appMarkup)
    }
    else {
      const head = body.indexOf('</head>')
      response.body = addNonce(body.slice(0, head), nonce) + body.slice(head)
      console.error('[nuxt-security] the app markup is unknown or changed after `render:html`, so no script of the body got a nonce')
    }

    const csp = fromEnvironment(security.csp)
    await hooks.callHook('security:csp', csp, { event })
    const header = csp.reportOnly ? 'content-security-policy-report-only' : 'content-security-policy'
    const frameAncestors = (event.context.securityFrameAncestors as string | false | undefined) ?? security.frameAncestors
    const policy = buildCsp(csp, nonce, frameAncestors)
    response.headers = { ...response.headers, [header]: policy }
    setResponseHeader(event, header, policy)
  })
})
