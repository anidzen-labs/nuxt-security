export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('security:csp', (csp) => {
    csp.frameSrc.push('https://embed.example')
  })
})
