export default defineEventHandler((event) => {
  if (getQuery(event).embed === '1') event.context.securityFrameAncestors = 'https://parent.example'
})
