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
  <b>Անվտանգության վերնագրեր և nonce-ով CSP մեկ մոդուլում։</b><br/>
  Յուրաքանչյուր սերվերային էջ ստանում է թարմ nonce իր բոլոր սկրիպտների վրա և Content-Security-Policy, որը թույլ է տալիս միայն դրանք։
</div>

<div align="center">
  <a href="README.md">🇬🇧 English</a> · <a href="README.ru.md">🇷🇺 Русский</a> · 🇦🇲 Հայերեն
</div>

---

## Տեղադրում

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

Առանց տարբերակների ամեն ինչ միացված է՝ ֆրեյմում ներդնելու արգելք, `nosniff`, `Referrer-Policy: same-origin`, տեսախցիկը, խոսափողը, տեղորոշումը և վճարումը փակող `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin` և ներքևի CSP-ն։

## Ինչ է թույլ տալիս CSP-ն

```text
default-src 'self'; script-src 'self' 'nonce-…' 'strict-dynamic'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self';
worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

- Nonce-ը ստեղծվում է յուրաքանչյուր պատասխանի համար `render:response` hook-ում և դրվում բոլոր
  `<script>` և `<link rel="modulepreload">` թեգերի վրա, ներառյալ `useHead`-ի inline սկրիպտները և
  այլ մոդուլների իրենց hook-երում ավելացրած սկրիպտները։ Հավելվածի կառուցած նշագրումն այն չի
  ստանում, ուստի `v-html`-ով եկած `<script>`-ը չի կատարվի։ Նշված սկրիպտների բեռնած chunk-երն
  անցնում են `'strict-dynamic'`-ով։
- Քեշից տրվող էջը (`swr`, `isr`) կրկնում է այն nonce-ը, որով կառուցվել է, իսկ որպես ստատիկ ֆայլ
  տրվող prerender արված էջը այս մոդուլից քաղաքականություն չի ստանում։
- `'unsafe-inline'`-ը մնում է `style-src`-ում. Vue-ն `style` կապերը գրում է inline։
- `nuxt dev`-ում CSP-ն անջատված է, այնտեղ Vite-ը տեղադրում է իր սկրիպտները։ Մնացած վերնագրերն աշխատում են։
- `csp.scriptSrc`-ը չի ընդունում `'unsafe-inline'`, `'unsafe-eval'`, `*`, `http:`, `https:` և `data:`. դրանցից ցանկացածը սկրիպտներին թույլ կտար անցնել nonce-ի կողքով։

## Տարբերակներ

| Տարբերակ | Լռելյայն | Ինչ է անում |
|---|---|---|
| `frameAncestors` | `'none'` | Ով կարող է ներդնել հավելվածը։ `'self' https://site.example` հայտնի ծնողի համար։ `false`-ը որոշումը թողնում է հավելվածին։ `X-Frame-Options`-ն ուղարկվում է միայն `'none'`-ի և `'self'`-ի համար |
| `referrerPolicy` | `same-origin` | `no-referrer` URL-ում գաղտնիք ունեցող էջերի համար |
| `permissionsPolicy` | տեսախցիկ, խոսափող, տեղորոշում, վճարում փակ | `false`-ը վերնագիր չի ուղարկում |
| `crossOriginOpenerPolicy` | `same-origin` | `false`-ը վերնագիր չի ուղարկում |
| `noStore` | `false` | Էջերին `Cache-Control: no-store`, հեշավորված `/_nuxt/`-ը քեշավորվում է մեկ տարով |
| `csp` | միացված | `false`-ն անջատում է։ Օբյեկտ՝ `connectSrc`, `imgSrc`, `mediaSrc`, `fontSrc`, `frameSrc`, `scriptSrc`, `styleSrc` (ցուցակ կամ բացատով/ստորակետով տող), `reportOnly`, `reportUri` |

Հավելվածի սեփական `routeRules`-ում տրված վերնագիրը գերակայում է մոդուլինին։

## Ըստ միջավայրերի

Աղբյուրները և ներդնելու կանոնը runtime config-ում են, ուստի մեկ կառուցված պատկերն աշխատում է ցանկացած միջավայրում.

```bash
NUXT_SECURITY_CSP_CONNECT_SRC="wss://rt.example.com https://api.example.com"
NUXT_SECURITY_CSP_FRAME_SRC="https://embed.example.com"
NUXT_SECURITY_CSP_REPORT_ONLY=true
NUXT_SECURITY_FRAME_ANCESTORS="'self' https://site.example.com"
```

Նոր քաղաքականությունը նախ թողարկեք `REPORT_ONLY=true`-ով, հետևեք բրաուզերի կոնսոլին կամ `reportUri`-ին, հետո անջատեք։

Մեկ պատասխանը կարելի է թույլ տալ ներդնել մյուսներից տարբեր. սերվերային middleware-ը դնում է `event.context.securityFrameAncestors` (աղբյուրների ցուցակ կամ `false`) և հանում `x-frame-options`-ը, և այդ պատասխանի քաղաքականությունն այն վերցնում է։ Սովորական դեպքը՝ դեմո էջ, որը ներդնում է լենդինգը։

Աղբյուրը, որը բխում է մեկ այլ runtime արժեքից, օրինակ՝ ֆրեյմում բացվող հավելվածի origin-ը, ավելացնում է `security:csp` Nitro hook-ը։ Այն ստանում է պատասխանի քաղաքականությունը մինչև գրվելը, ուստի հասցեն ապրում է մեկ միջավայրի փոփոխականում, ոչ թե երկուսում։

```ts
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('security:csp', (csp) => {
    const { embedUrl } = useRuntimeConfig().public
    if (embedUrl) csp.frameSrc.push(new URL(embedUrl).origin)
  })
})
```

Ընթացիկ հարցման nonce-ը `event.context.cspNonce`-ում է սերվերային կոդի համար, որը գրում է իր `<script>`-ը։

## Մշակում

```bash
pnpm install
pnpm lint && pnpm typecheck
pnpm test:unit
pnpm test:e2e
```

E2E-ն կառուցում է իրական Nuxt հավելված և կարդում նրա վերնագրերն ու HTML-ը։

## Լիցենզիա

[AGPL-3.0-only](LICENSE)
