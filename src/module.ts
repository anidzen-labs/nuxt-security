import { addServerPlugin, createResolver, defineNuxtModule } from '@nuxt/kit'
import type { NuxtModule } from '@nuxt/schema'
import type { H3Event } from 'h3'
import { mergeRules, resolveSecurity, staticRules, type ResolvedCsp, type SecurityModuleOptions } from './runtime/shared/policy'

export type { ResolvedCsp, SecurityCspOptions, SecurityModuleOptions } from './runtime/shared/policy'

declare module 'nitropack/types' {
  interface NitroRuntimeHooks {
    'security:csp': (csp: ResolvedCsp, context: { event: H3Event }) => void | Promise<void>
  }
}

export type ModuleOptions = SecurityModuleOptions

const security: NuxtModule<ModuleOptions> = defineNuxtModule<ModuleOptions>().with({
  meta: {
    name: '@anidzen/nuxt-security',
    configKey: 'security',
    compatibility: { nuxt: '>=4.2.0' },
  },
  defaults: {},
  setup(options, nuxt) {
    const resolver = createResolver(import.meta.url)
    const security = resolveSecurity(options)

    const nuxtOptions = nuxt.options as unknown as { routeRules?: Record<string, Record<string, unknown>> }
    nuxtOptions.routeRules = mergeRules((nuxtOptions.routeRules ??= {}), staticRules(security))

    const runtimeConfig = nuxt.options.runtimeConfig as Record<string, unknown>
    runtimeConfig.security = { frameAncestors: security.frameAncestors, csp: security.csp }

    if (security.csp && !nuxt.options.dev) {
      nuxt.options.build.transpile.push(resolver.resolve('./runtime'))
      addServerPlugin(resolver.resolve('./runtime/server/plugins/csp'))
    }
  },
})

export default security
