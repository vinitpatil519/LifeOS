import { existsSync, readFileSync, writeFileSync, renameSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { randomBytes } from 'node:crypto'
import apple from './apple.js'

export function localCalendar(dir, read) {
  const path = resolve(dir, 'apple.enc'),
    secret = resolve(dir, 'apple.key')
  if (!existsSync(secret)) writeFileSync(secret, randomBytes(32), { mode: 0o600, flag: 'wx' })
  const vault = {
    load: () => (existsSync(path) ? readFileSync(path, 'utf8') : null),
    save(value) {
      writeFileSync(path + '.tmp', value, { mode: 0o600 })
      renameSync(path + '.tmp', path)
    },
    remove: () => rmSync(path, { force: true }),
  }
  return apple.service({ vault, read, key: readFileSync(secret) })
}
