const blob = require('@vercel/blob')
const { plannerStore } = require('../lib/cloud.js')
const { service } = require('../lib/apple.js')
const path = 'lifeos/apple.enc'
const vault = {
  async load() {
    const result = await blob.get(path, { access: 'private', useCache: false })
    if (!result) return null
    if (result.statusCode !== 200) throw Error('Calendar unavailable')
    return new Response(result.stream).text()
  },
  save: (value) => blob.put(path, value, { access: 'private', addRandomSuffix: false, allowOverwrite: true }),
  remove: () => blob.del(path),
}
const planner = plannerStore(blob, 'lifeos/planner.json')
const calendar = service({
  vault,
  key: Buffer.from(process.env.LIFEOS_CALENDAR_KEY || '', 'hex'),
  read: async () => (await planner.read()).record,
})

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Content-Type', 'application/json')
  const send = (code, data) => {
    res.statusCode = code
    res.end(JSON.stringify(data))
  }
  const sameOrigin = req.headers.origin
    ? req.headers.origin === 'https://' + req.headers.host
    : req.headers['sec-fetch-site'] === 'same-origin'
  if (
    req.method !== 'POST' ||
    req.headers['x-lifeos-client'] !== '1' ||
    !sameOrigin ||
    !/^application\/json\b/i.test(req.headers['content-type'] || '') ||
    req.headers['sec-fetch-site'] === 'cross-site'
  )
    return send(403, {})
  if (process.env.VERCEL_ENV !== 'production') return send(200, { available: false })
  try {
    return send(200, await calendar(req.body, true))
  } catch {
    return send(503, { error: 'Calendar sync paused. Your planner is saved separately.' })
  }
}
