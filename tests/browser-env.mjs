// The headless browser needs more space than some system temp quotas allow.
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const path = fileURLToPath(new URL('../node_modules/.tmp', import.meta.url))
mkdirSync(path, { recursive: true, mode: 0o700 })
process.env.TMPDIR = path
