const blob = require('@vercel/blob')
const { getCache } = require('@vercel/functions')
const { plannerStore, handler } = require('../lib/cloud.js')
const path = process.env.VERCEL_ENV === 'production' ? 'lifeos/planner.json' : 'lifeos/preview.json'
module.exports = handler(plannerStore(blob, path), getCache({ namespace: path }))
