const valid = require('../public/validate.js')

// Never use a preview to read or write the live planner.
function plannerStore(blob, path) {
  async function read() {
    // Compression can turn an object's strong ETag into a weak HTTP validator.
    // Conditional writes need the exact tag for the stored representation.
    const result = await blob.get(path, {
      access: 'private',
      useCache: false,
      headers: { 'accept-encoding': 'identity' },
    })
    if (!result) return { record: { version: 0, data: null } }
    if (result.statusCode !== 200 || !result.blob.etag) throw Error('Missing Blob metadata')
    const record = await new Response(result.stream).json()
    if (!Number.isSafeInteger(record.version) || record.version < 1 || !valid(record.data)) {
      throw Error('Invalid stored planner')
    }
    return { record, etag: result.blob.etag }
  }

  async function write(change) {
    if (!Number.isSafeInteger(change?.version) || change.version < 0 || !valid(change.data)) {
      return { code: 400, body: { error: 'Invalid planner' } }
    }
    const { record, etag } = await read()
    if (record.version !== change.version) return { code: 409, body: record }
    const next = { version: record.version + 1, data: change.data }
    const payload = JSON.stringify(next)
    if (Buffer.byteLength(payload) > 4000000) return { code: 413, body: { error: 'Planner too large' } }
    try {
      await blob.put(path, payload, {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        // First creation must also be exclusive.
        allowOverwrite: !!etag,
        ...(etag ? { ifMatch: etag } : {}),
      })
      return { code: 200, body: next }
    } catch (error) {
      // An overlapping first write or a failed precondition needs the winning version.
      const latest = await read()
      if (latest.record.version !== record.version) return { code: 409, body: latest.record }
      throw error
    }
  }
  return { read, write }
}

// Authentication runs at Vercel's deployment boundary. This is a single-owner project.
function handler(store, cache) {
  // A hint for foreground tabs only. The planner and all write preconditions
  // always come from private Blob. Cache failures must never reject a save.
  async function announce(version) {
    if (!cache || !version) return
    try {
      // A delayed notification for an older save cannot hide a newer one.
      // Keep the marker longer than the client's three-minute full refresh.
      await cache.set('changed-' + (version - 1), version, { ttl: 300 })
    } catch {
      console.warn('Planner revision cache unavailable')
    }
  }
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store')
    const send = (code, body) => {
      res.statusCode = code
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(body))
    }
    if (req.headers['sec-fetch-site'] === 'cross-site') return send(403, { error: 'Cross-site request' })
    if (!['GET', 'PUT'].includes(req.method)) return send(405, { error: 'Unsupported method' })
    try {
      if (req.method === 'GET') {
        if (req.query?.health === '1') {
          await store.read()
          return send(200, { status: 'ready', storage: 'private-blob' })
        }
        if (req.headers['x-lifeos-client'] !== '1') return send(403, { error: 'Planner request required' })
        const version = req.headers['x-lifeos-version']
        const unchanged = () => {
          res.statusCode = 204
          return res.end()
        }
        const poll = cache && req.headers['x-lifeos-poll'] === '1'
        if (poll && /^[1-9]\d{0,15}$/.test(version)) {
          const hint = await cache.get('changed-' + version).catch(() => null)
          if (!hint) return unchanged()
        }
        const { record } = await store.read()
        if (record.data && String(record.version) === version) return unchanged()
        return send(200, record)
      }
      if (
        req.headers['x-lifeos-client'] !== '1' ||
        !/^application\/json\b/i.test(req.headers['content-type'] || '')
      ) {
        return send(403, { error: 'Planner request required' })
      }
      if (req.headers.origin && req.headers.origin !== 'https://' + req.headers.host) {
        return send(403, { error: 'Origin mismatch' })
      }
      const { code, body } = await store.write(req.body)
      if (code === 200) await announce(body.version)
      return send(code, body)
    } catch (error) {
      // Log only the error category, never the planner or credentials.
      const reason = ['Invalid stored planner', 'Missing Blob metadata'].includes(error.message)
        ? error.message
        : error.constructor.name
      console.error('Planner storage unavailable', req.method, reason)
      return send(503, { error: 'Planner storage unavailable' })
    }
  }
}
module.exports = { plannerStore, handler }
