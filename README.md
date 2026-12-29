<div align="center">
  <img src="https://raw.githubusercontent.com/anidzen-labs/Design-assets/main/anidzen/TRANSPARENT_WHITE_RING.png" height="144px" alt="Anidzen Labs">
  <h1>
    @anidzen/nuxt-security
  </h1>
</div>

<div align="center">

  <a href="https://github.com/anidzen-labs/nuxt-security/actions/workflows/ci.yml">
    <img src="https://github.com/anidzen-labs/nuxt-security/actions/workflows/ci.yml/badge.svg" alt="CI/CD"/>
  </a>
  <img src="https://img.shields.io/badge/Nuxt-4.2+-00DC82?style=flat-square&logo=nuxtdotjs&logoColor=white" alt="Nuxt 4.2+"/>
  <img src="https://img.shields.io/badge/License-AGPL--3.0-lightgrey?style=flat-square" alt="License"/>

</div>

<div align="center">
  <b>Security headers and a nonce CSP in one module.</b><br/>
  Every server-rendered page gets a fresh nonce on each of its scripts and a Content-Security-Policy that lets only those run.
</div>

<div align="center">
  🇬🇧 English · <a href="README.ru.md">🇷🇺 Русский</a> · <a href="README.hy.md">🇦🇲 Հայերեն</a>
</div>

---

## Install

```bash
pnpm add @anidzen/nuxt-security
```

```ts
export default defineNuxtConfig({
  modules: ['@anidzen/nuxt-security'],
  security: {
    frameAncestors: "'none'",
    csp: { connectSrc: ['wss://realtime.example.com'] },
  },
})
```

With no options every protection is on: framing forbidden, `nosniff`, `Referrer-Policy: same-origin`,
`Permissions-Policy` closing camera, microphone, geolocation and payment, `Cross-Origin-Opener-Policy:
same-origin` and the CSP below.

## What the CSP allows

```text
default-src 'self'; script-src 'self' 'nonce-…' 'strict-dynamic'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self';
worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

- The nonce is drawn per response in the `render:response` hook and put on every `<script>` and
  `<link rel="modulepreload">` tag, inline ones from `useHead` and scripts other modules add in
  their own hooks included. The markup your app rendered gets none, so a `<script>` that arrives
  through `v-html` does not run. Chunks the marked scripts load pass through `'strict-dynamic'`.
- A page served from a cache (`swr`, `isr`) repeats the nonce it was rendered with, and a
  prerendered page served as a static file gets no policy from this module.
- `'unsafe-inline'` stays in `style-src`: Vue writes `style` bindings inline.
- The CSP is off under `nuxt dev`, where Vite injects its own scripts. The other headers stay on.
- `csp.scriptSrc` refuses `'unsafe-inline'`, `'unsafe-eval'`, `*`, `http:`, `https:` and `data:`:
  any of them would let scripts run past the nonce.

## Options

| Option | Default | Meaning |
|---|---|---|
| `frameAncestors` | `'none'` | Who may frame the app. `'self' https://site.example` for a known parent. `false` leaves framing to the app. `X-Frame-Options` is sent only for `'none'` and `'self'` |
| `referrerPolicy` | `same-origin` | `no-referrer` for pages with a secret in the URL |
| `permissionsPolicy` | camera, microphone, geolocation, payment closed | `false` sends none |
| `crossOriginOpenerPolicy` | `same-origin` | `false` sends none |
| `noStore` | `false` | Pages get `Cache-Control: no-store`, hashed `/_nuxt/` assets stay cached for a year |
| `csp` | on | `false` turns it off. Object: `connectSrc`, `imgSrc`, `mediaSrc`, `fontSrc`, `frameSrc`, `scriptSrc`, `styleSrc` (list or space/comma separated string), `reportOnly`, `reportUri` |

A header the app sets in its own `routeRules` wins over the module's.

## Per environment

The sources and the framing rule are runtime config, so one built image serves every environment:

```bash
NUXT_SECURITY_CSP_CONNECT_SRC="wss://rt.example.com https://api.example.com"
NUXT_SECURITY_CSP_FRAME_SRC="https://embed.example.com"
NUXT_SECURITY_CSP_REPORT_ONLY=true
NUXT_SECURITY_FRAME_ANCESTORS="'self' https://site.example.com"
```

Roll a new policy out with `REPORT_ONLY=true` first, watch the browser console or `reportUri`,
then switch it off.

One response can be framed differently from the rest: a server middleware sets
`event.context.securityFrameAncestors` (a source list or `false`) and removes `x-frame-options`,
and the policy of that response carries it. A demo page embedded by the marketing site is the usual case.

A source that follows from another runtime value, such as the origin of an app the page frames,
comes from the `security:csp` Nitro hook. It gets the policy of the response before it is written,
so the URL lives in one env variable instead of two:

```ts
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('security:csp', (csp) => {
    const { embedUrl } = useRuntimeConfig().public
    if (embedUrl) csp.frameSrc.push(new URL(embedUrl).origin)
  })
})
```

The nonce of the current request is on `event.context.cspNonce` for server code that writes its
own `<script>`.

## Development

```bash
pnpm install
pnpm lint && pnpm typecheck
pnpm test:unit
pnpm test:e2e
```

The e2e suite builds a real Nuxt app and reads its headers and HTML.

## License

[AGPL-3.0-only](LICENSE)
