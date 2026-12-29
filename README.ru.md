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
  <b>Заголовки безопасности и CSP с nonce в одном модуле.</b><br/>
  Каждая серверная страница получает свежий nonce на всех своих скриптах и Content-Security-Policy, которая пускает только их.
</div>

<div align="center">
  <a href="README.md">🇬🇧 English</a> · 🇷🇺 Русский · <a href="README.hy.md">🇦🇲 Հայերեն</a>
</div>

---

## Установка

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

Без опций включено всё: запрет встраивания во фрейм, `nosniff`, `Referrer-Policy: same-origin`,
`Permissions-Policy`, закрывающая камеру, микрофон, геолокацию и оплату, `Cross-Origin-Opener-Policy:
same-origin` и CSP ниже.

## Что разрешает CSP

```text
default-src 'self'; script-src 'self' 'nonce-…' 'strict-dynamic'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self';
worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

- Nonce генерируется на каждый ответ в хуке `render:response` и ставится на все теги `<script>` и
  `<link rel="modulepreload">`, включая inline-скрипты из `useHead` и скрипты, которые другие
  модули добавляют своими хуками. Разметка, которую отрисовало приложение, его не получает, поэтому
  `<script>`, пришедший через `v-html`, не выполнится. Чанки, которые подгружают помеченные
  скрипты, проходят по `'strict-dynamic'`.
- Страница из кэша (`swr`, `isr`) повторяет nonce, с которым была отрисована, а пререндеренная
  страница, отданная статическим файлом, не получает политику от этого модуля.
- `'unsafe-inline'` остаётся в `style-src`: Vue пишет `style`-биндинги инлайном.
- Под `nuxt dev` CSP выключена, там Vite вставляет свои скрипты. Остальные заголовки работают.
- `csp.scriptSrc` не принимает `'unsafe-inline'`, `'unsafe-eval'`, `*`, `http:`, `https:` и `data:`:
  любой из них пропустил бы скрипты мимо nonce.

## Опции

| Опция | По умолчанию | Что делает |
|---|---|---|
| `frameAncestors` | `'none'` | Кто может встроить приложение. `'self' https://site.example` для известного родителя. `false` оставляет решение приложению. `X-Frame-Options` уходит только для `'none'` и `'self'` |
| `referrerPolicy` | `same-origin` | `no-referrer` для страниц с секретом в URL |
| `permissionsPolicy` | камера, микрофон, геолокация, оплата закрыты | `false` не отправляет заголовок |
| `crossOriginOpenerPolicy` | `same-origin` | `false` не отправляет заголовок |
| `noStore` | `false` | Страницам `Cache-Control: no-store`, хешированные `/_nuxt/` кешируются на год |
| `csp` | включена | `false` выключает. Объект: `connectSrc`, `imgSrc`, `mediaSrc`, `fontSrc`, `frameSrc`, `scriptSrc`, `styleSrc` (список или строка через пробел/запятую), `reportOnly`, `reportUri` |

Заголовок, который приложение задало в своих `routeRules`, важнее заголовка модуля.

## По окружениям

Источники и правило встраивания лежат в runtime config, поэтому один собранный образ работает в любом окружении:

```bash
NUXT_SECURITY_CSP_CONNECT_SRC="wss://rt.example.com https://api.example.com"
NUXT_SECURITY_CSP_FRAME_SRC="https://embed.example.com"
NUXT_SECURITY_CSP_REPORT_ONLY=true
NUXT_SECURITY_FRAME_ANCESTORS="'self' https://site.example.com"
```

Новую политику выкатывайте сначала с `REPORT_ONLY=true`, смотрите консоль браузера или `reportUri`,
потом выключайте.

Один ответ можно разрешить встраивать иначе, чем остальные: серверный middleware задаёт
`event.context.securityFrameAncestors` (список источников или `false`) и снимает `x-frame-options`,
и политика этого ответа его подхватит. Обычный случай: демо-страница, которую встраивает лендинг.

Источник, который следует из другого runtime-значения, например origin приложения во фрейме,
добавляет Nitro-хук `security:csp`. Он получает политику ответа до того, как её запишут,
поэтому адрес живёт в одной переменной окружения, а не в двух:

```ts
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('security:csp', (csp) => {
    const { embedUrl } = useRuntimeConfig().public
    if (embedUrl) csp.frameSrc.push(new URL(embedUrl).origin)
  })
})
```

Nonce текущего запроса лежит в `event.context.cspNonce` для серверного кода, который пишет свой `<script>`.

## Разработка

```bash
pnpm install
pnpm lint && pnpm typecheck
pnpm test:unit
pnpm test:e2e
```

E2E собирает настоящее Nuxt-приложение и читает его заголовки и HTML.

## Лицензия

[AGPL-3.0-only](LICENSE)
