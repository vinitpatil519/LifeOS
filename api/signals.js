const blob = require('@vercel/blob')
const { getCache } = require('@vercel/functions')
const { signalStore, handler } = require('../lib/signals.js')
const path = process.env.VERCEL_ENV === 'production' ? 'lifeos/health.json' : 'lifeos/health-preview.json'
module.exports = handler(signalStore(blob, getCache({ namespace: path }), path))
