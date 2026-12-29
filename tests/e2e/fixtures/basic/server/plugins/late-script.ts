export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:html', (html) => {
    html.head.push('<script>window.lateConfig = {}</script>')
    html.body.push('<script>window.lateBody = {}</script>')
  })
})
