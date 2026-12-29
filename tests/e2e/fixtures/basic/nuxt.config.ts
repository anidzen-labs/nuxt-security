import security from '../../../../src/module'

export default defineNuxtConfig({
  modules: [security],
  devtools: { enabled: false },
  compatibilityDate: '2026-09-01',
  security: {
    frameAncestors: '\'self\' https://site.example',
    csp: { connectSrc: ['wss://build.example'] },
  },
})
